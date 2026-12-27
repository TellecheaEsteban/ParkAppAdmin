import { useState } from 'react'
import { View, Text, StyleSheet, Pressable } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { Card, StatCard, ProgressBar, EmptyState, LoadingBlock, ErrorBlock } from '../components'
import { dashboardApi, ExecutiveDashboard, Overstays } from '../api/admin.dashboard.api'
import { useAsync } from '../hooks/useAsync'
import { useNav } from '../nav'
import { colors, alpha, themedStyles } from '../theme'
import { currentMonth, shiftMonth, monthLabel, money } from './income'

type StatColor = 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'teal'

// KPIs of features that are no longer in the app's menu (older Manager builds).
const HIDDEN_KPIS = /penalizaci|incidencia|liquidaci/i

/** The month picker, same as Ingresos. */
function MonthBar({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const isCurrent = month >= currentMonth()
  return (
    <View style={m_.monthBar}>
      <Pressable onPress={() => onChange(shiftMonth(month, -1))} style={m_.monthBtn} hitSlop={8}>
        <Feather name="chevron-left" size={18} color={colors.foreground} />
      </Pressable>
      <Text style={m_.monthText}>{monthLabel(month)}</Text>
      <Pressable
        onPress={() => onChange(shiftMonth(month, 1))}
        disabled={isCurrent}
        style={[m_.monthBtn, isCurrent && { opacity: 0.3 }]}
        hitSlop={8}
      >
        <Feather name="chevron-right" size={18} color={colors.foreground} />
      </Pressable>
    </View>
  )
}

const overdueLabel = (h: number) => (h < 24 ? `${Math.max(1, h)} h de atraso` : `${Math.floor(h / 24)} d ${h % 24} h de atraso`)

/** Active reservations past their exit — live, not tied to the month. */
function OverstaysCard({ data }: { data: Overstays }) {
  const { navigate } = useNav()
  if (data.count === 0) return null
  const shown = data.items.slice(0, 5)
  return (
    <Card style={{ padding: 16, borderColor: alpha(colors.red, 30) }}>
      <View style={m_.titleRow}>
        <Feather name="alert-triangle" size={16} color={colors.red} />
        <Text style={[m_.cardTitle, { color: colors.red, marginBottom: 0 }]}>
          {data.count === 1 ? '1 estadía excedida' : `${data.count} estadías excedidas`}
        </Text>
      </View>
      <Text style={m_.hint}>
        Reservas activas cuya hora de salida ya pasó. Si el auto ya se fue, registrá la salida para cerrarlas.
      </Text>
      <View style={{ gap: 6, marginTop: 10 }}>
        {shown.map(o => (
          <Pressable
            key={o.id}
            onPress={() => navigate('reservation-detail', { id: o.id })}
            style={({ pressed }) => [m_.overRow, pressed && { backgroundColor: colors.muted }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={m_.overTitle} numberOfLines={1}>{o.vehicle} · {o.user}</Text>
              <Text style={m_.overSub} numberOfLines={1}>{o.id} · salida {o.salidaPrevista ?? '—'}</Text>
            </View>
            <Text style={m_.overLate}>{overdueLabel(o.overdueHours)}</Text>
            <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
          </Pressable>
        ))}
        {data.count > shown.length && <Text style={m_.hint}>+ {data.count - shown.length} más</Text>}
      </View>
    </Card>
  )
}

function OccupancyCard({ o }: { o: NonNullable<ExecutiveDashboard['occupancy']> }) {
  const diff = Math.round((o.avgPct - o.previousAvgPct) * 10) / 10
  return (
    <Card style={{ padding: 16 }}>
      <Text style={m_.cardTitle}>Ocupación</Text>
      {o.elapsedHours === 0 ? (
        <Text style={m_.hint}>El mes todavía no empezó.</Text>
      ) : o.capacity === 0 ? (
        <Text style={m_.hint}>Configurá cuántas plazas ofrecés en la app para ver la ocupación.</Text>
      ) : (
        <View style={{ gap: 10 }}>
          <View style={m_.occRow}>
            <Text style={m_.occValue}>{o.avgPct.toLocaleString('es-AR')}%</Text>
            <Text style={m_.occSub}>promedio de {o.capacity} {o.capacity === 1 ? 'plaza' : 'plazas'} para la app</Text>
          </View>
          <ProgressBar pct={o.avgPct} color={colors.primary} />
          <Text style={[m_.hint, o.previousAvgPct > 0 && { color: diff >= 0 ? colors.emerald : colors.red }]}>
            {o.previousAvgPct > 0
              ? `${diff >= 0 ? '↑' : '↓'} ${Math.abs(diff).toLocaleString('es-AR')} puntos vs mes anterior (${o.previousAvgPct.toLocaleString('es-AR')}%)`
              : 'Sin ocupación el mes anterior'}
          </Text>
          <View style={m_.peakBox}>
            <Feather name="trending-up" size={14} color={colors.mutedForeground} />
            <Text style={m_.peakText}>
              Pico: <Text style={{ fontWeight: '700', color: colors.foreground }}>{o.peakPct.toLocaleString('es-AR')}%</Text>
              {o.peakAt ? ` el ${o.peakAt} h` : ''}
            </Text>
          </View>
        </View>
      )}
    </Card>
  )
}

// Two-hour blocks keep 24 hours readable on a phone.
const BLOCK = 2
const BLOCKS = 24 / BLOCK

/** Bookings by weekday × time of day as a shaded grid (plain Views, no SVG). */
function DemandHeatmap({ demand }: { demand: NonNullable<ExecutiveDashboard['demand']> }) {
  const grid = demand.matrix.map(day =>
    Array.from({ length: BLOCKS }, (_, b) => day.slice(b * BLOCK, b * BLOCK + BLOCK).reduce((a, n) => a + n, 0)),
  )
  const max = Math.max(1, ...grid.flat())
  // Busiest block, to say it in words too.
  let best = { day: -1, block: -1, n: 0 }
  grid.forEach((row, d) => row.forEach((n, b) => { if (n > best.n) best = { day: d, block: b, n } }))

  return (
    <Card style={{ padding: 16 }}>
      <Text style={m_.cardTitle}>Demanda por día y hora</Text>
      {demand.total === 0 ? (
        <EmptyState icon="calendar" title="Sin reservas este mes" message="Acá vas a ver qué días y horarios piden más lugar." />
      ) : (
        <View style={{ gap: 3 }}>
          <View style={m_.hmRow}>
            <View style={m_.hmDayCol} />
            {Array.from({ length: BLOCKS }, (_, b) => (
              <Text key={b} style={m_.hmHour}>{b % 2 === 0 ? b * BLOCK : ''}</Text>
            ))}
          </View>
          {grid.map((row, d) => (
            <View key={d} style={m_.hmRow}>
              <Text style={[m_.hmDay, m_.hmDayCol]}>{demand.weekdays[d]}</Text>
              {row.map((n, b) => (
                <View
                  key={b}
                  style={[m_.hmCell, n > 0 && { backgroundColor: alpha(colors.primary, 15 + Math.round((n / max) * 75)), borderColor: 'transparent' }]}
                />
              ))}
            </View>
          ))}
          <Text style={[m_.hint, { marginTop: 8 }]}>
            Reservas según el día y la hora de entrada ({demand.total} en el mes). Más oscuro = más pedidos.
            {best.n > 0 ? ` El horario más pedido: ${demand.weekdays[best.day]} de ${best.block * BLOCK} a ${best.block * BLOCK + BLOCK} h.` : ''}
          </Text>
        </View>
      )}
    </Card>
  )
}

function RevenueByRate({ rows }: { rows: NonNullable<ExecutiveDashboard['revenueByRate']> }) {
  const total = rows.reduce((a, r) => a + r.revenue, 0)
  return (
    <Card style={{ padding: 16 }}>
      <Text style={m_.cardTitle}>Ingresos por tipo de tarifa</Text>
      {rows.length === 0 ? (
        <Text style={m_.hint}>Sin reservas completadas este mes.</Text>
      ) : (
        <View style={{ gap: 12 }}>
          {rows.map(r => {
            const pct = total ? Math.round((r.revenue / total) * 100) : 0
            return (
              <View key={r.key} style={{ gap: 4 }}>
                <View style={m_.rateRow}>
                  <Text style={m_.rateLabel}>{r.label}</Text>
                  <Text style={m_.rateValue}>{money(r.revenue)}</Text>
                </View>
                <ProgressBar pct={pct} color={colors.emerald} />
                <Text style={m_.hint}>{r.count} {r.count === 1 ? 'reserva' : 'reservas'} · {pct}% de los ingresos</Text>
              </View>
            )
          })}
          <Text style={m_.hint}>Según la duración de cada reserva y tus tarifas actuales.</Text>
        </View>
      )}
    </Card>
  )
}

/**
 * Reportes → Métricas: one month of the owner's parkings (or one) against the
 * month before — outcomes, occupancy, demand, income by rate — plus the live
 * list of overstays.
 */
export function MetricsReport({ parkingId }: { parkingId?: string }) {
  const [month, setMonth] = useState(currentMonth())
  const state = useAsync(() => dashboardApi.executive(parkingId, month), [parkingId, month])
  const over = useAsync(() => dashboardApi.overstays(parkingId), [parkingId])

  const bar = <MonthBar month={month} onChange={setMonth} />
  if (state.status === 'loading') return <View style={{ gap: 12 }}>{bar}<LoadingBlock /></View>
  if (state.status === 'error') return <View style={{ gap: 12 }}>{bar}<ErrorBlock message={state.error} onRetry={state.reload} /></View>

  const d = state.data
  const kpis = d.kpis.filter(k => !HIDDEN_KPIS.test(k.label))
  // An older Manager ignores `month` and sends lifetime totals only.
  const monthly = d.month != null

  return (
    <View style={{ gap: 12 }}>
      {monthly ? bar : <Text style={m_.hint}>El servidor todavía no tiene las métricas por mes: estos son los totales históricos.</Text>}
      {over.status === 'success' && <OverstaysCard data={over.data} />}
      <View style={m_.grid}>
        {kpis.map(k => (
          <StatCard key={k.label} label={k.label} value={k.value} sub={k.sub} trend={k.trend} color={k.color as StatColor} />
        ))}
      </View>
      {d.occupancy && <OccupancyCard o={d.occupancy} />}
      {d.demand && <DemandHeatmap demand={d.demand} />}
      {d.revenueByRate && <RevenueByRate rows={d.revenueByRate} />}
    </View>
  )
}

const m_ = themedStyles(() => StyleSheet.create({
  monthBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  monthBtn: { padding: 6, borderRadius: 8 },
  monthText: { fontSize: 15, fontWeight: '600', color: colors.foreground, minWidth: 140, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cardTitle: { fontSize: 11, fontWeight: '700', color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  hint: { fontSize: 11, color: colors.mutedForeground },
  overRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: alpha(colors.red, 15), backgroundColor: alpha(colors.red, 5) },
  overTitle: { fontSize: 13, fontWeight: '600', color: colors.foreground },
  overSub: { fontSize: 11, color: colors.mutedForeground, marginTop: 1 },
  overLate: { fontSize: 11, fontWeight: '700', color: colors.red },
  occRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  occValue: { fontSize: 28, fontWeight: '700', color: colors.foreground },
  occSub: { fontSize: 12, color: colors.mutedForeground },
  peakBox: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  peakText: { fontSize: 12, color: colors.mutedForeground },
  hmRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  hmDayCol: { width: 30 },
  hmDay: { fontSize: 10, fontWeight: '600', color: colors.mutedForeground },
  hmHour: { flex: 1, fontSize: 9, color: colors.mutedForeground },
  hmCell: { flex: 1, aspectRatio: 1, borderRadius: 3, borderWidth: 1, borderColor: colors.border },
  rateRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  rateLabel: { fontSize: 13, fontWeight: '600', color: colors.foreground },
  rateValue: { fontSize: 13, fontWeight: '700', color: colors.emerald },
}))
