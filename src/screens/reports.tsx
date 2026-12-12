import { useState } from 'react'
import { View, Text, StyleSheet, Pressable, Alert } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { Screen, SectionHeader, Card, Tabs, Btn, LoadingBlock, ErrorBlock } from '../components'
import { dashboardApi } from '../api/admin.dashboard.api'
import { useAsync } from '../hooks/useAsync'
import { ExecutiveDashboardView } from './dashboard'
import { reportsApi } from '../api/admin.reports.api'
import { useParkingFilter } from '../hooks/useParkingFilter'
import { colors, themedStyles } from '../theme'
import { IncomeReport } from './income'

type Period = 'day' | 'week' | 'month'

const PERIOD_TABS: Record<string, Period> = { Diario: 'day', Semanal: 'week', Mensual: 'month' }
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const DAY_MS = 86_400_000

const p2 = (n: number) => String(n).padStart(2, '0')
const ymd = (d: Date) => `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`
const todayUtc = () => {
  const n = new Date()
  return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()))
}

/** Moves the reference date by one day / week / month. */
function shift(date: Date, period: Period, delta: number): Date {
  if (period === 'day') return new Date(date.getTime() + delta * DAY_MS)
  if (period === 'week') return new Date(date.getTime() + delta * 7 * DAY_MS)
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + delta, 1))
}

/** Human label for the period that contains `date`, and whether it is in the future. */
function describe(date: Date, period: Period): { label: string; isCurrentOrFuture: boolean } {
  const today = todayUtc()
  if (period === 'day') {
    return { label: ymd(date), isCurrentOrFuture: date.getTime() >= today.getTime() }
  }
  if (period === 'week') {
    const start = new Date(date.getTime() - ((date.getUTCDay() + 6) % 7) * DAY_MS)
    const end = new Date(start.getTime() + 6 * DAY_MS)
    const todayStart = new Date(today.getTime() - ((today.getUTCDay() + 6) % 7) * DAY_MS)
    return { label: `${ymd(start)} al ${ymd(end)}`, isCurrentOrFuture: start.getTime() >= todayStart.getTime() }
  }
  const cur = today.getUTCFullYear() * 12 + today.getUTCMonth()
  const sel = date.getUTCFullYear() * 12 + date.getUTCMonth()
  return { label: `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`, isCurrentOrFuture: sel >= cur }
}

// KPIs of features that are no longer in the app's menu.
const HIDDEN_KPIS = /penalizaci|incidencia|liquidaci/i

/** Métricas: the owner's KPIs (optionally for one parking). */
function MetricsBody({ parkingId }: { parkingId?: string }) {
  const state = useAsync(() => dashboardApi.executive(parkingId), [parkingId])
  if (state.status === 'loading') return <LoadingBlock />
  if (state.status === 'error') return <ErrorBlock message={state.error} onRetry={state.reload} />
  return <ExecutiveDashboardView d={{ ...state.data, kpis: state.data.kpis.filter(k => !HIDDEN_KPIS.test(k.label)) }} />
}

export function ReportsScreen() {
  const [view, setView] = useState('Métricas')
  const [tab, setTab] = useState('Diario')
  const [date, setDate] = useState(todayUtc())
  const [busy, setBusy] = useState<'download' | 'share' | null>(null)
  const { parkingId, node: parkingFilter } = useParkingFilter()
  // The filter only shows with 2+ parkings; then name the parking on each row.
  const multiParking = parkingFilter != null && !parkingId

  const period = PERIOD_TABS[tab]
  const { label, isCurrentOrFuture } = describe(date, period)

  // Native modules are loaded on demand: a build made before they were added
  // would otherwise crash the whole app at startup.
  const loadNative = () => {
    try {
      return { FS: require('expo-file-system') as typeof import('expo-file-system'), Sharing: require('expo-sharing') as typeof import('expo-sharing') }
    } catch {
      Alert.alert('Falta actualizar la app', 'Reconstruí la app nativa (npm run android) para poder descargar reportes.')
      return null
    }
  }

  const run = async (action: 'download' | 'share') => {
    setBusy(action)
    try {
      const native = loadNative()
      if (!native) return
      const { FS, Sharing } = native
      const report = await reportsApi.export(period, ymd(date), parkingId || undefined)

      if (action === 'download') {
        // The user picks the destination folder (e.g. Descargas) once per download.
        let folder: InstanceType<typeof FS.Directory>
        try {
          folder = await FS.Directory.pickDirectoryAsync()
        } catch {
          return // picker cancelled
        }
        const saved = folder.createFile(report.filename, 'text/csv')
        saved.write(report.content)
        Alert.alert('Reporte descargado', `Se guardó como ${report.filename}.`)
        return
      }

      const file = new FS.File(FS.Paths.cache, report.filename)
      file.create({ overwrite: true })
      file.write(report.content)
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('No disponible', 'Este dispositivo no permite compartir archivos.')
        return
      }
      await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: 'Compartir reporte' })
    } catch (e) {
      Alert.alert('No se pudo completar', e instanceof Error ? e.message : 'Intentá de nuevo.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Screen>
      <SectionHeader title="Reportes" subtitle={view === 'Métricas' ? 'Cómo vienen tus cocheras' : view === 'Ingresos' ? 'Ingresos y reservas completadas del mes' : 'Descargá un CSV con el resumen del período'} />
      <Tabs tabs={['Métricas', 'Ingresos', 'Descargar']} active={view} onChange={setView} />
      {parkingFilter && <View style={{ marginBottom: 12 }}>{parkingFilter}</View>}
      {view === 'Métricas' ? <MetricsBody parkingId={parkingId} /> : view === 'Ingresos' ? <IncomeReport parkingId={parkingId} showParking={multiParking} /> : (<>
      <Tabs tabs={Object.keys(PERIOD_TABS)} active={tab} onChange={(t) => { setTab(t); setDate(todayUtc()) }} />

      <Card style={{ padding: 16, gap: 14 }}>
        <Text style={rp.sectionLabel}>Período</Text>
        <View style={rp.pickerRow}>
          <Pressable onPress={() => setDate(shift(date, period, -1))} style={rp.pickerBtn} hitSlop={8}>
            <Feather name="chevron-left" size={18} color={colors.foreground} />
          </Pressable>
          <Text style={rp.pickerText}>{label}</Text>
          <Pressable
            onPress={() => setDate(shift(date, period, 1))}
            disabled={isCurrentOrFuture}
            style={[rp.pickerBtn, isCurrentOrFuture && { opacity: 0.3 }]}
            hitSlop={8}
          >
            <Feather name="chevron-right" size={18} color={colors.foreground} />
          </Pressable>
        </View>
        <Text style={rp.hint}>
          Archivo CSV para Excel o Google Sheets: el detalle de cada reserva completada y, abajo, un resumen por estacionamiento (reservas por estado, horas, ingresos y ticket promedio).
          {period === 'week' ? ' La semana va de lunes a domingo.' : ''}
        </Text>
        <Btn variant="primary" disabled={busy !== null} onPress={() => run('download')}>
          {busy === 'download' ? 'Descargando…' : 'Descargar reporte'}
        </Btn>
        <Btn variant="secondary" disabled={busy !== null} onPress={() => run('share')}>
          {busy === 'share' ? 'Preparando…' : 'Compartir reporte'}
        </Btn>
      </Card>
      </>)}
    </Screen>
  )
}

const rp = themedStyles(() => StyleSheet.create({
  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.5 },
  pickerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  pickerBtn: { padding: 6, borderRadius: 8 },
  pickerText: { fontSize: 15, fontWeight: '600', color: colors.foreground, minWidth: 190, textAlign: 'center' },
  hint: { fontSize: 11, color: colors.mutedForeground },
}))
