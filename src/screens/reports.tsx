import { useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Screen, SectionHeader, Tabs, Card, MiniBarChart, ProgressBar, LoadingBlock, ErrorBlock } from '../components'
import { reportsApi, GeneralReport, FunnelStage, RetentionReport, RankingEntry } from '../api/admin.reports.api'
import { useAsync } from '../hooks/useAsync'
import { colors } from '../theme'

function GeneralTab({ data }: { data: GeneralReport }) {
  return (
    <View style={{ gap: 12 }}>
      <Card style={{ padding: 16 }}>
        <Text style={rp.cardTitle}>Reservas diarias — últimos 7 días</Text>
        <MiniBarChart data={data.reservasDiarias.map(d => ({ label: d.date.split(' ')[0], value: d.reservas }))} color={colors.primary} />
      </Card>
      <Card style={{ padding: 16 }}>
        <Text style={rp.cardTitle}>Métricas del período</Text>
        <View style={{ gap: 10 }}>
          {data.periodMetrics.map(m => (
            <View key={m.label} style={rp.metricRow}>
              <View>
                <Text style={rp.metricLabel}>{m.label}</Text>
                <Text style={rp.metaText}>{m.sub}</Text>
              </View>
              <Text style={rp.metricValue}>{m.value}</Text>
            </View>
          ))}
        </View>
      </Card>
      <Card style={{ padding: 16 }}>
        <Text style={rp.cardTitle}>Comisiones mensuales</Text>
        <MiniBarChart data={data.comisionesMensuales.map(d => ({ label: d.mes, value: d.comisiones }))} color={colors.primary} formatValue={v => `$${(v / 1000000).toFixed(1)}M`} />
      </Card>
      <Card style={{ padding: 16 }}>
        <Text style={rp.cardTitle}>Usuarios activos vs nuevos</Text>
        <MiniBarChart data={data.usuariosActivos.map(d => ({ label: d.mes, value: d.activos }))} color={colors.blue} />
      </Card>
      <Card style={{ padding: 16 }}>
        <Text style={rp.cardTitle}>Reservas por ciudad — mes actual</Text>
        <View style={{ gap: 10 }}>
          {data.reservasPorCiudad.map(c => (
            <View key={c.city}>
              <View style={rp.cityRow}>
                <Text style={rp.cityName}>{c.city}</Text>
                <Text style={rp.cityCount}>{c.count} · {c.pct}%</Text>
              </View>
              <ProgressBar pct={c.pct} color={colors.blue} />
            </View>
          ))}
        </View>
      </Card>
    </View>
  )
}

function FunnelTab({ data }: { data: FunnelStage[] }) {
  return (
    <Card style={{ padding: 16 }}>
      <Text style={rp.cardTitle}>Funnel Driver App — mes actual</Text>
      <Text style={[rp.metaText, { marginBottom: 16 }]}>Conversión desde búsqueda hasta reserva completada</Text>
      <View style={{ gap: 12 }}>
        {data.map((f, i) => {
          const pct = Math.round((f.count / data[0].count) * 100)
          const dropFrom = i > 0 ? Math.round(((data[i - 1].count - f.count) / data[i - 1].count) * 100) : 0
          return (
            <View key={f.stage}>
              <View style={rp.funnelHeader}>
                <Text style={rp.funnelStage}>{f.stage}</Text>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  {i > 0 && <Text style={rp.dropText}>-{dropFrom}%</Text>}
                  <Text style={rp.funnelCount}>{f.count.toLocaleString()}</Text>
                  <Text style={rp.metaText}>{pct}%</Text>
                </View>
              </View>
              <View style={rp.funnelTrack}>
                <View style={[rp.funnelFill, { width: `${pct}%`, backgroundColor: `hsl(${220 - i * 20}, 80%, ${55 - i * 3}%)` }]} />
              </View>
            </View>
          )
        })}
      </View>
    </Card>
  )
}

function RetentionTab({ data }: { data: RetentionReport }) {
  return (
    <View style={{ gap: 12 }}>
      {data.metrics.map(m => (
        <Card key={m.label} style={{ padding: 16 }}>
          <Text style={rp.retentionLabel}>{m.label}</Text>
          <Text style={rp.retentionValue}>{m.value}</Text>
          <Text style={rp.metaText}>{m.sub}</Text>
        </Card>
      ))}
      <Card style={{ padding: 16 }}>
        <Text style={rp.cardTitle}>Usuarios activos mensuales</Text>
        <MiniBarChart data={data.usuariosActivos.map(d => ({ label: d.mes, value: d.activos }))} color={colors.primary} />
      </Card>
    </View>
  )
}

function RankingTab({ data }: { data: RankingEntry[] }) {
  return (
    <Card>
      <View style={rp.rankHeader}><Text style={rp.cardTitle}>Ranking operativo — mes actual</Text></View>
      {data.map((p, i) => (
        <View key={p.name} style={rp.rankRow}>
          <View style={[rp.rankBadge, i === 0 && { backgroundColor: 'rgba(251,191,36,0.2)' }, i === 1 && { backgroundColor: 'rgba(148,163,184,0.2)' }]}>
            <Text style={[rp.rankNum, i === 0 && { color: colors.amber }, i === 1 && { color: colors.slate }]}>{i + 1}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={rp.rankName}>{p.name}</Text>
            <Text style={rp.metaText}>{p.reservas} reservas · ${p.ingresos.toLocaleString()}</Text>
            <View style={{ marginTop: 6 }}><ProgressBar pct={p.ocupacion} color={colors.blue} /></View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[rp.rankStat, { color: p.noShow > 10 ? colors.red : p.noShow > 5 ? colors.amber : colors.emerald }]}>{p.noShow}% no-show</Text>
            <Text style={[rp.rankStat, { color: p.cancelacion > 12 ? colors.amber : colors.mutedForeground }]}>{p.cancelacion}% cancel.</Text>
          </View>
        </View>
      ))}
    </Card>
  )
}

export function ReportsScreen() {
  const [tab, setTab] = useState('General')

  const generalState = useAsync(() => reportsApi.general(), [])
  const funnelState = useAsync(() => reportsApi.funnel(), [])
  const retentionState = useAsync(() => reportsApi.retention(), [])
  const rankingState = useAsync(() => reportsApi.ranking(), [])

  const tabState = tab === 'General' ? generalState
    : tab === 'Funnel' ? funnelState
    : tab === 'Retención' ? retentionState
    : rankingState

  return (
    <Screen>
      <SectionHeader title="Reportes & Analytics" subtitle="Métricas globales de la plataforma" />
      <Tabs tabs={['General', 'Funnel', 'Retención', 'Ranking']} active={tab} onChange={setTab} />
      {tabState.status === 'loading' && <LoadingBlock />}
      {tabState.status === 'error' && <ErrorBlock message={tabState.error} onRetry={tabState.reload} />}
      {tab === 'General' && generalState.status === 'success' && <GeneralTab data={generalState.data} />}
      {tab === 'Funnel' && funnelState.status === 'success' && <FunnelTab data={funnelState.data} />}
      {tab === 'Retención' && retentionState.status === 'success' && <RetentionTab data={retentionState.data} />}
      {tab === 'Ranking' && rankingState.status === 'success' && <RankingTab data={rankingState.data} />}
    </Screen>
  )
}

const rp = StyleSheet.create({
  cardTitle: { fontSize: 13, fontWeight: '600', color: colors.foreground, marginBottom: 12 },
  metaText: { fontSize: 11, color: colors.mutedForeground },

  metricRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metricLabel: { fontSize: 13, color: colors.foreground },
  metricValue: { fontSize: 14, fontWeight: '700', fontFamily: 'monospace', color: colors.blue },

  cityRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  cityName: { fontSize: 13, color: colors.foreground, fontWeight: '600' },
  cityCount: { fontSize: 12, color: colors.blue, fontFamily: 'monospace' },

  funnelHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6, alignItems: 'center' },
  funnelStage: { fontSize: 13, color: colors.foreground },
  funnelCount: { fontSize: 13, fontWeight: '600', color: colors.foreground, fontFamily: 'monospace' },
  dropText: { fontSize: 11, color: colors.red },
  funnelTrack: { height: 20, backgroundColor: colors.muted, borderRadius: 4, overflow: 'hidden' },
  funnelFill: { height: '100%', borderRadius: 4 },

  retentionLabel: { fontSize: 11, color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  retentionValue: { fontSize: 24, fontWeight: '700', color: colors.blue, fontFamily: 'monospace' },

  rankHeader: { padding: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  rankRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  rankBadge: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.muted, alignItems: 'center', justifyContent: 'center' },
  rankNum: { fontSize: 12, fontWeight: '700', color: colors.mutedForeground },
  rankName: { fontSize: 13, fontWeight: '600', color: colors.foreground },
  rankStat: { fontSize: 10, fontFamily: 'monospace' },
})
