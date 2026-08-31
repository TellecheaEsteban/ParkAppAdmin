import { useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { Screen, SectionHeader, Tabs, StatCard, Card, Badge, MiniBarChart, LoadingBlock, ErrorBlock } from '../components'
import { colors, alpha } from '../theme'
import { dashboardApi, ExecutiveDashboard, OperationalDashboard } from '../api/admin.dashboard.api'
import { useAsync } from '../hooks/useAsync'

type StatColor = 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'teal'
const alertColor: Record<string, string> = { error: colors.red, warning: colors.amber, info: colors.blue }
const stateColor: Record<string, string> = { emerald: colors.emerald, amber: colors.amber, red: colors.red, orange: colors.orange }

function ExecutiveDashboardView({ d }: { d: ExecutiveDashboard }) {
  return (
    <View style={{ gap: 16 }}>
      <View style={ds.grid}>
        {d.kpis.map(k => (
          <StatCard key={k.label} label={k.label} value={k.value} sub={k.sub} trend={k.trend} color={k.color as StatColor} />
        ))}
      </View>

      <Card style={{ padding: 16 }}>
        <Text style={ds.cardTitle}>Reservas diarias — últimos 7 días</Text>
        <MiniBarChart data={d.reservasDiarias.map(r => ({ label: r.date.split(' ')[0], value: r.reservas }))} color={colors.primary} />
      </Card>

      <Card style={{ padding: 16 }}>
        <Text style={ds.cardTitle}>Comisiones mensuales</Text>
        <MiniBarChart
          data={d.comisionesMensuales.map(c => ({ label: c.mes, value: c.comisiones }))}
          color={colors.primary}
          formatValue={v => `$${(v / 1000000).toFixed(1)}M`}
        />
      </Card>

      <Card style={{ padding: 16 }}>
        <Text style={ds.cardTitle}>Usuarios nuevos</Text>
        <MiniBarChart data={d.usuariosNuevos.map(u => ({ label: u.mes, value: u.nuevos }))} color={colors.accent} />
        <View style={ds.miniStatRow}>
          <Text style={ds.miniStatLabel}>Usuarios activos</Text>
          <Text style={[ds.miniStatValue, { color: colors.emerald }]}>{d.usuariosActivos.toLocaleString('es-AR')}</Text>
        </View>
        <View style={ds.miniStatRow}>
          <Text style={ds.miniStatLabel}>Retention M/M</Text>
          <Text style={[ds.miniStatValue, { color: colors.blue }]}>{d.retentionMoM}</Text>
        </View>
      </Card>

      <Card style={{ padding: 16 }}>
        <View style={ds.cardTitleRow}>
          <Feather name="activity" size={14} color={colors.amber} />
          <Text style={ds.cardTitle}>Alertas recientes</Text>
        </View>
        <View style={{ gap: 8 }}>
          {d.alerts.map((a, i) => (
            <View key={i} style={[ds.alertRow, { backgroundColor: alpha(alertColor[a.type], 6), borderColor: alpha(alertColor[a.type], 20) }]}>
              <Feather name={a.icon as keyof typeof Feather.glyphMap} size={14} color={alertColor[a.type]} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={ds.alertText}>{a.text}</Text>
                <Text style={ds.alertTime}>{a.time}</Text>
              </View>
            </View>
          ))}
        </View>
      </Card>
    </View>
  )
}

function OperationalDashboardView({ d }: { d: OperationalDashboard }) {
  return (
    <View style={{ gap: 16 }}>
      <View style={ds.grid}>
        {d.kpis.map(k => (
          <StatCard key={k.label} label={k.label} value={k.value} sub={k.sub} color={k.color as StatColor} />
        ))}
      </View>

      <Card style={{ padding: 16 }}>
        <View style={ds.cardTitleRow}>
          <Text style={ds.cardTitle}>Reservas activas ahora</Text>
          <Badge status="ACTIVE" label="En tiempo real" />
        </View>
        <View style={{ gap: 8 }}>
          {d.activeReservations.map(r => (
            <View key={r.id} style={[ds.alertRow, { backgroundColor: alpha(colors.emerald, 6), borderColor: alpha(colors.emerald, 15) }]}>
              <View style={{ flex: 1 }}>
                <Text style={ds.alertText}>{r.user}</Text>
                <Text style={ds.alertTime}>{r.parking} · {r.desde} → {r.hasta}</Text>
              </View>
              <Text style={[ds.miniStatValue, { color: colors.emerald, fontSize: 12 }]}>{r.id}</Text>
            </View>
          ))}
          <Text style={ds.moreText}>+ {d.moreActiveCount} más activas</Text>
        </View>
      </Card>

      <Card style={{ padding: 16 }}>
        <Text style={ds.cardTitle}>Estado de parkings</Text>
        <View style={ds.grid}>
          {d.parkingStates.map(st => (
            <View key={st.label} style={[ds.stateBox, { backgroundColor: alpha(stateColor[st.color], 10), borderColor: alpha(stateColor[st.color], 20) }]}>
              <Text style={[ds.stateCount, { color: stateColor[st.color] }]}>{st.count}</Text>
              <Text style={ds.stateLabel}>{st.label}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card style={{ padding: 16 }}>
        <Text style={ds.cardTitle}>Incidencias abiertas</Text>
        <View style={{ gap: 8 }}>
          {d.openIncidents.map(inc => (
            <View key={inc.id} style={[ds.alertRow, { backgroundColor: alpha(inc.priority === 'HIGH' ? colors.red : colors.amber, 6), borderColor: alpha(inc.priority === 'HIGH' ? colors.red : colors.amber, 20) }]}>
              <View style={{ flex: 1 }}>
                <Text style={ds.alertText}>{inc.id} · {inc.label}</Text>
                <Text style={ds.alertTime}>{inc.parking} · {inc.time}</Text>
              </View>
              <Badge status={inc.priority} />
            </View>
          ))}
        </View>
      </Card>

      <Card style={{ padding: 16 }}>
        <View style={ds.cardTitleRow}>
          <Feather name="activity" size={14} color={colors.emerald} />
          <Text style={ds.cardTitle}>Estado del sistema</Text>
          <Text style={{ fontSize: 11, color: colors.emerald, marginLeft: 'auto' }}>Todos operativos</Text>
        </View>
        <View style={ds.grid}>
          {d.systemServices.map(sv => (
            <View key={sv} style={[ds.serviceBox, { backgroundColor: alpha(colors.emerald, 6), borderColor: alpha(colors.emerald, 15) }]}>
              <View style={ds.serviceDot} />
              <Text style={ds.serviceLabel}>{sv}</Text>
            </View>
          ))}
        </View>
      </Card>
    </View>
  )
}

export function DashboardScreen() {
  const [tab, setTab] = useState('Ejecutivo')

  const execState = useAsync(() => dashboardApi.executive(), [])
  const opState = useAsync(() => dashboardApi.operational(), [])

  const state = tab === 'Ejecutivo' ? execState : opState

  return (
    <Screen>
      <SectionHeader title="Dashboard" subtitle="Vista global de la plataforma" />
      <Tabs tabs={['Ejecutivo', 'Operacional']} active={tab} onChange={setTab} />
      {state.status === 'loading' && <LoadingBlock />}
      {state.status === 'error' && <ErrorBlock message={state.error} onRetry={state.reload} />}
      {tab === 'Ejecutivo' && execState.status === 'success' && <ExecutiveDashboardView d={execState.data} />}
      {tab === 'Operacional' && opState.status === 'success' && <OperationalDashboardView d={opState.data} />}
    </Screen>
  )
}

const ds = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cardTitle: { fontSize: 13, fontWeight: '600', color: colors.foreground, marginBottom: 12 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  miniStatRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8, marginTop: 8, borderTopWidth: 1, borderTopColor: colors.border },
  miniStatLabel: { fontSize: 11, color: colors.mutedForeground },
  miniStatValue: { fontSize: 12, fontWeight: '600' },
  alertRow: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 8, borderWidth: 1, alignItems: 'center' },
  alertText: { fontSize: 13, color: colors.foreground },
  alertTime: { fontSize: 11, color: colors.mutedForeground, marginTop: 2 },
  moreText: { fontSize: 11, color: colors.mutedForeground, textAlign: 'center', paddingTop: 4 },
  stateBox: { flexGrow: 1, flexBasis: '47%', padding: 12, borderRadius: 8, borderWidth: 1 },
  stateCount: { fontSize: 22, fontWeight: '700' },
  stateLabel: { fontSize: 11, color: colors.mutedForeground, marginTop: 2 },
  serviceBox: { flexGrow: 1, flexBasis: '47%', flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 8, borderWidth: 1 },
  serviceDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.emerald },
  serviceLabel: { fontSize: 12, color: colors.foreground },
})
