import { useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { Screen, SectionHeader, Card, Input, Select, MonoId, EmptyState, LoadingBlock, ErrorBlock } from '../components'
import { auditApi, AuditSummary } from '../api/admin.audit.api'
import { useAsync } from '../hooks/useAsync'
import { colors, alpha } from '../theme'

const actionIcons: Record<string, keyof typeof Feather.glyphMap> = {
  COMMISSION_CHANGE: 'dollar-sign', INCIDENT_RESOLVED: 'check-circle', PARKING_SUSPENDED: 'pause',
  SETTLEMENT_PAID: 'dollar-sign', PENALTY_WAIVED: 'x-circle', USER_BLOCKED: 'user', PARKING_APPROVED: 'check-circle',
}

const actionColors: Record<string, string> = {
  COMMISSION_CHANGE: '#60A5FA', INCIDENT_RESOLVED: '#34D399', PARKING_SUSPENDED: '#F87171',
  SETTLEMENT_PAID: '#34D399', PENALTY_WAIVED: '#C084FC', USER_BLOCKED: '#F87171', PARKING_APPROVED: '#34D399',
}

const actionLabels: Record<string, string> = {
  COMMISSION_CHANGE: 'Cambio de comisión', INCIDENT_RESOLVED: 'Incidencia resuelta', PARKING_SUSPENDED: 'Parking suspendido',
  SETTLEMENT_PAID: 'Liquidación pagada', PENALTY_WAIVED: 'Penalización perdonada', USER_BLOCKED: 'Usuario bloqueado', PARKING_APPROVED: 'Parking aprobado',
}

export function AuditScreen() {
  const [search, setSearch] = useState('')
  const [actionFilter, setActionFilter] = useState('')

  const logState = useAsync(() => auditApi.log(), [])
  const summaryState = useAsync(() => auditApi.summary(), [])

  if (logState.status === 'loading') return <Screen><SectionHeader title="Auditoría" /><LoadingBlock /></Screen>
  if (logState.status === 'error') return <Screen><SectionHeader title="Auditoría" /><ErrorBlock message={logState.error} onRetry={logState.reload} /></Screen>

  const auditLog = logState.data
  const summary: AuditSummary | null = summaryState.status === 'success' ? summaryState.data : null

  const filtered = auditLog.filter(l =>
    (l.user.toLowerCase().includes(search.toLowerCase()) || l.entityId.toLowerCase().includes(search.toLowerCase())) &&
    (!actionFilter || l.action === actionFilter),
  )

  return (
    <Screen>
      <SectionHeader title="Auditoría" subtitle="Registro de acciones administrativas" />

      {summary && (
        <View style={au.statGrid}>
          <View style={[au.statBox, { backgroundColor: alpha(colors.blue, 6), borderColor: alpha(colors.blue, 20) }]}>
            <Text style={[au.statCount, { color: colors.blue }]}>{summary.actionsToday}</Text>
            <Text style={au.statLabel}>Acciones hoy</Text>
          </View>
          <View style={[au.statBox, { backgroundColor: alpha(colors.primary, 6), borderColor: alpha(colors.primary, 20) }]}>
            <Text style={[au.statCount, { color: colors.primary }]}>{summary.actionsThisMonth}</Text>
            <Text style={au.statLabel}>Este mes</Text>
          </View>
          <View style={[au.statBox, { backgroundColor: alpha(colors.emerald, 6), borderColor: alpha(colors.emerald, 20) }]}>
            <Text style={[au.statCount, { color: colors.emerald }]}>{summary.activeAdminUsers}</Text>
            <Text style={au.statLabel}>Admins activos</Text>
          </View>
          <View style={[au.statBox, { backgroundColor: alpha(colors.red, 6), borderColor: alpha(colors.red, 20) }]}>
            <Text style={[au.statCount, { color: colors.red }]}>{summary.criticalActions}</Text>
            <Text style={au.statLabel}>Críticas</Text>
          </View>
        </View>
      )}

      <Card>
        <View style={au.filters}>
          <Input placeholder="Buscar por usuario o entidad..." value={search} onChangeText={setSearch} style={{ flex: 1 }} />
          <Select value={actionFilter} onChange={setActionFilter} options={[
            { value: '', label: 'Todas' },
            ...Object.keys(actionLabels).map(k => ({ value: k, label: actionLabels[k] })),
          ]} />
        </View>
        {filtered.length === 0 ? (
          <EmptyState icon="file-text" title="Sin resultados" />
        ) : filtered.map(l => {
          const color = actionColors[l.action] ?? colors.mutedForeground
          const icon = actionIcons[l.action] ?? 'activity'
          return (
            <View key={l.id} style={au.logRow}>
              <View style={[au.iconWrap, { backgroundColor: alpha(color, 12) }]}>
                <Feather name={icon} size={13} color={color} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={au.actionLabel}>{actionLabels[l.action] ?? l.action}</Text>
                  <MonoId value={l.entityId} />
                </View>
                <Text style={au.metaText}>{l.user} · {l.timestamp}</Text>
                {l.reason ? <Text style={au.reasonText}>{l.reason}</Text> : null}
                {l.prev && l.next ? (
                  <View style={{ flexDirection: 'row', gap: 6, marginTop: 2 }}>
                    <Text style={au.prevText}>{l.prev}</Text>
                    <Text style={au.metaText}>→</Text>
                    <Text style={au.nextText}>{l.next}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          )
        })}
      </Card>
    </Screen>
  )
}

const au = StyleSheet.create({
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  statBox: { flexGrow: 1, flexBasis: '47%', padding: 12, borderRadius: 8, borderWidth: 1 },
  statCount: { fontSize: 20, fontWeight: '700' },
  statLabel: { fontSize: 11, color: colors.mutedForeground, marginTop: 2 },

  filters: { flexDirection: 'row', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.border },

  logRow: { flexDirection: 'row', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: alpha(colors.border, 60) },
  iconWrap: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  actionLabel: { fontSize: 13, fontWeight: '600', color: colors.foreground },
  metaText: { fontSize: 11, color: colors.mutedForeground, marginTop: 1 },
  reasonText: { fontSize: 11, color: colors.mutedForeground, fontStyle: 'italic', marginTop: 2 },
  prevText: { fontFamily: 'monospace', fontSize: 11, color: colors.red },
  nextText: { fontFamily: 'monospace', fontSize: 11, color: colors.emerald },
})
