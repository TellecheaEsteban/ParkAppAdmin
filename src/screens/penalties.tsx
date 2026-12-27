import { useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { Screen, SectionHeader, Card, Badge, Btn, Input, Select, MonoId, ListRow, DetailField, ActionModal, EmptyState, LoadingBlock, ErrorBlock } from '../components'
import { penaltiesApi, PenaltyRule } from '../api/admin.penalties.api'
import { useAsync } from '../hooks/useAsync'
import { useParkingFilter } from '../hooks/useParkingFilter'
import { useNav } from '../nav'
import { colors, alpha, themedStyles } from '../theme'

const waiveReasons = [
  { value: '', label: 'Seleccionar motivo' },
  { value: 'Error del sistema', label: 'Error del sistema' },
  { value: 'Caso excepcional', label: 'Caso excepcional' },
  { value: 'Resolución de soporte', label: 'Resolución de soporte' },
  { value: 'Cortesía', label: 'Cortesía' },
  { value: 'Otro', label: 'Otro' },
]

export function PenaltiesScreen() {
  const { navigate } = useNav()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const { parkingId, node: parkingFilter } = useParkingFilter()

  const state = useAsync(() => penaltiesApi.list({ parkingId }), [parkingId])
  const rulesState = useAsync(() => penaltiesApi.getRules(), [])

  if (state.status === 'loading') return <Screen><SectionHeader title="Penalizaciones" /><LoadingBlock /></Screen>
  if (state.status === 'error') return <Screen><SectionHeader title="Penalizaciones" /><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>

  const penalties = state.data
  const typeLabels: Record<string, string> = rulesState.status === 'success'
    ? Object.fromEntries(Object.entries(rulesState.data).map(([k, v]) => [k, v.label]))
    : {}

  const filtered = penalties.filter(p =>
    (p.id.includes(search) || p.responsible.toLowerCase().includes(search.toLowerCase())) &&
    (!statusFilter || p.status === statusFilter),
  )
  const totalPending = penalties.filter(p => p.status === 'PENDING').reduce((s, p) => s + p.amount, 0)

  return (
    <Screen>
      <SectionHeader title="Penalizaciones" subtitle="Control de penalizaciones activas y resueltas" />

      <View style={pn.statGrid}>
        <View style={[pn.statBox, { backgroundColor: alpha(colors.amber, 6), borderColor: alpha(colors.amber, 20) }]}>
          <Text style={[pn.statCount, { color: colors.amber }]}>{penalties.filter(p => p.status === 'PENDING').length}</Text>
          <Text style={pn.statLabel}>Pendientes</Text>
        </View>
        <View style={[pn.statBox, { backgroundColor: alpha(colors.orange, 6), borderColor: alpha(colors.orange, 20) }]}>
          <Text style={[pn.statCount, { color: colors.orange }]}>{penalties.filter(p => p.status === 'DISPUTED').length}</Text>
          <Text style={pn.statLabel}>Disputadas</Text>
        </View>
        <View style={[pn.statBox, { backgroundColor: alpha(colors.emerald, 6), borderColor: alpha(colors.emerald, 20) }]}>
          <Text style={[pn.statCount, { color: colors.emerald }]}>{penalties.filter(p => p.status === 'PAID').length}</Text>
          <Text style={pn.statLabel}>Cobradas</Text>
        </View>
        <View style={[pn.statBox, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Text style={[pn.statCount, { color: colors.amber, fontSize: 16 }]}>${totalPending.toLocaleString()}</Text>
          <Text style={pn.statLabel}>Monto pendiente</Text>
        </View>
      </View>

      <Card>
        <View style={pn.filters}>
          <Input placeholder="Buscar por ID o responsable..." value={search} onChangeText={setSearch} style={{ flex: 1 }} />
          <Select value={statusFilter} onChange={setStatusFilter} options={[
            { value: '', label: 'Todos' }, { value: 'PENDING', label: 'Pendientes' }, { value: 'PAID', label: 'Pagadas' },
            { value: 'WAIVED', label: 'Perdonadas' }, { value: 'DISPUTED', label: 'Disputadas' },
          ]} />
        </View>
        {parkingFilter && <View style={pn.parkingFilterRow}>{parkingFilter}</View>}
        {filtered.length === 0 ? (
          <EmptyState icon="check-circle" title="No hay penalizaciones" />
        ) : filtered.map(p => (
          <ListRow
            key={p.id}
            onPress={() => navigate('penalty-detail', { id: p.id })}
            title={<View style={pn.rowTitleWrap}><MonoId value={p.id} /><Badge status={p.status} /></View>}
            subtitle={`${typeLabels[p.type] ?? p.type} · ${p.responsible}`}
            trailing={<Text style={pn.amountText}>${p.amount.toLocaleString()}</Text>}
          />
        ))}
      </Card>
    </Screen>
  )
}

export function PenaltyDetailScreen() {
  const { params } = useNav()
  const [showWaive, setShowWaive] = useState(false)
  const [waiveReason, setWaiveReason] = useState('')

  const state = useAsync(() => penaltiesApi.getById(String(params.id)), [params.id])
  const rulesState = useAsync(() => penaltiesApi.getRules(), [])

  if (state.status === 'loading') return <Screen><LoadingBlock /></Screen>
  if (state.status === 'error') return <Screen><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>

  const pen = state.data
  const rules: Record<string, PenaltyRule> = rulesState.status === 'success' ? rulesState.data : {}
  const typeLabels: Record<string, string> = Object.fromEntries(Object.entries(rules).map(([k, v]) => [k, v.label]))

  return (
    <Screen>
      <View style={pn.header}>
        <View style={pn.rowTitleWrap}><MonoId value={pen.id} /><Badge status={pen.status} /></View>
        <Text style={pn.metaText}>{typeLabels[pen.type] ?? pen.type}</Text>
      </View>

      <View style={pn.actionsRow}>
        {(pen.status === 'PENDING' || pen.status === 'DISPUTED') && (
          <>
            <Btn variant="danger" size="sm" onPress={() => setShowWaive(true)}>Perdonar</Btn>
            <Btn variant="primary" size="sm">{pen.status === 'DISPUTED' ? 'Confirmar' : 'Marcar cobrada'}</Btn>
          </>
        )}
      </View>

      <Card style={{ padding: 16, marginBottom: 12 }}>
        <Text style={pn.sectionLabel}>Detalles</Text>
        <View style={pn.fieldsWrap}>
          <DetailField label="Tipo" value={typeLabels[pen.type] ?? pen.type} />
          <DetailField label="Responsable" value={pen.responsible} />
          <DetailField label="Beneficiario" value={pen.beneficiary} />
          <DetailField label="Reserva relacionada" value={pen.reservation ? <MonoId value={pen.reservation} /> : '—'} />
          <DetailField label="Importe" value={`$${pen.amount.toLocaleString()}`} />
          <DetailField label="Fecha" value={pen.createdAt} />
        </View>
        {rules[pen.type] && (
          <>
            <Text style={[pn.sectionLabel, { marginTop: 8 }]}>Regla aplicada</Text>
            <View style={pn.ruleBox}>
              <Text style={pn.ruleTitle}>{rules[pen.type].label}</Text>
              <Text style={pn.metaText}>{rules[pen.type].description}</Text>
            </View>
          </>
        )}
      </Card>

      <Card style={{ padding: 16 }}>
        <Text style={pn.sectionLabel}>Historial</Text>
        <View style={{ gap: 8 }}>
          <View>
            <MonoId value={pen.createdAt} />
            <Text style={pn.historyText}>Penalización creada</Text>
            <Text style={pn.metaText}>Automático — sistema</Text>
          </View>
          {pen.status === 'DISPUTED' && (
            <View>
              <MonoId value={pen.createdAt} />
              <Text style={[pn.historyText, { color: colors.orange }]}>Disputada por el responsable</Text>
            </View>
          )}
        </View>
      </Card>

      <ActionModal visible={showWaive} onClose={() => setShowWaive(false)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <Feather name="alert-triangle" size={18} color={colors.amber} />
          <View>
            <Text style={pn.modalTitle}>Perdonar penalización</Text>
            <Text style={pn.metaText}>{pen.id} · ${pen.amount.toLocaleString()}</Text>
          </View>
        </View>
        <Text style={pn.fieldLabelBlock}>Motivo obligatorio *</Text>
        <Select value={waiveReason} onChange={setWaiveReason} options={waiveReasons} />
        <View style={pn.modalActions}>
          <Btn variant="secondary" onPress={() => setShowWaive(false)}>Cancelar</Btn>
          <Btn variant="primary" disabled={!waiveReason} onPress={() => setShowWaive(false)}>Confirmar perdón</Btn>
        </View>
      </ActionModal>
    </Screen>
  )
}

const pn = themedStyles(() => StyleSheet.create({
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  statBox: { flexGrow: 1, flexBasis: '47%', padding: 14, borderRadius: 8, borderWidth: 1 },
  statCount: { fontSize: 20, fontWeight: '700' },
  statLabel: { fontSize: 11, color: colors.mutedForeground, marginTop: 2 },

  filters: { flexDirection: 'row', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  parkingFilterRow: { paddingHorizontal: 14, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  amountText: { fontSize: 13, fontWeight: '600', fontFamily: 'monospace', color: colors.foreground },
  metaText: { fontSize: 12, color: colors.mutedForeground },

  header: { marginBottom: 14 },
  actionsRow: { flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap' },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },
  fieldsWrap: { flexDirection: 'row', flexWrap: 'wrap' },

  ruleBox: { padding: 10, borderRadius: 6, borderWidth: 1, borderColor: colors.border, backgroundColor: alpha(colors.muted, 60), gap: 4 },
  ruleTitle: { fontSize: 13, fontWeight: '600', color: colors.foreground },

  historyText: { fontSize: 13, color: colors.foreground, marginTop: 2 },

  modalTitle: { fontSize: 14, fontWeight: '700', color: colors.foreground },
  fieldLabelBlock: { fontSize: 11, color: colors.mutedForeground, marginBottom: 6 },
  modalActions: { flexDirection: 'row', gap: 10, justifyContent: 'flex-end', marginTop: 16 },
}))
