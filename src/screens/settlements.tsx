import { useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { Screen, SectionHeader, Card, Badge, Btn, Input, Select, MonoId, ListRow, EmptyState, ActionModal, LoadingBlock, ErrorBlock } from '../components'
import { settlementsApi } from '../api/admin.settlements.api'
import { useAsync } from '../hooks/useAsync'
import { useParkingFilter } from '../hooks/useParkingFilter'
import { useNav } from '../nav'
import { colors, alpha, themedStyles } from '../theme'

const payMethods = [
  { value: '', label: 'Seleccionar método' },
  { value: 'Transferencia bancaria', label: 'Transferencia bancaria' },
  { value: 'Cheque', label: 'Cheque' },
  { value: 'Efectivo', label: 'Efectivo' },
  { value: 'Otro', label: 'Otro' },
]

export function SettlementsScreen() {
  const { navigate } = useNav()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const { parkingId, node: parkingFilter } = useParkingFilter()

  const state = useAsync(() => settlementsApi.list({ parkingId }), [parkingId])

  if (state.status === 'loading') return <Screen><SectionHeader title="Liquidaciones" /><LoadingBlock /></Screen>
  if (state.status === 'error') return <Screen><SectionHeader title="Liquidaciones" /><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>

  const settlements = state.data
  const filtered = settlements.filter(s => s.parking.toLowerCase().includes(search.toLowerCase()) && (!statusFilter || s.status === statusFilter))
  const pending = settlements.filter(s => s.status === 'PENDING').reduce((acc, s) => acc + s.total, 0)

  return (
    <Screen>
      <SectionHeader title="Liquidaciones" subtitle="Períodos de comisiones por estacionamiento" />

      <View style={st.statGrid}>
        <View style={[st.statBox, { backgroundColor: alpha(colors.amber, 6), borderColor: alpha(colors.amber, 20) }]}>
          <Text style={[st.statValue, { color: colors.amber }]}>${pending.toLocaleString()}</Text>
          <Text style={st.statLabel}>Total pendiente de cobro</Text>
        </View>
        <View style={[st.statBox, { backgroundColor: alpha(colors.emerald, 6), borderColor: alpha(colors.emerald, 20) }]}>
          <Text style={[st.statValue, { color: colors.emerald }]}>{settlements.filter(s => s.status === 'PAID').length}</Text>
          <Text style={st.statLabel}>Liquidaciones pagadas</Text>
        </View>
        <View style={[st.statBox, { backgroundColor: alpha(colors.orange, 6), borderColor: alpha(colors.orange, 20) }]}>
          <Text style={[st.statValue, { color: colors.orange }]}>{settlements.filter(s => s.status === 'DISPUTED').length}</Text>
          <Text style={st.statLabel}>En disputa</Text>
        </View>
      </View>

      <Card>
        <View style={st.filters}>
          <Input placeholder="Buscar por parking..." value={search} onChangeText={setSearch} style={{ flex: 1 }} />
          <Select value={statusFilter} onChange={setStatusFilter} options={[
            { value: '', label: 'Todos' }, { value: 'PENDING', label: 'Pendientes' }, { value: 'PAID', label: 'Pagadas' }, { value: 'DISPUTED', label: 'En disputa' },
          ]} />
        </View>
        {parkingFilter && <View style={st.parkingFilterRow}>{parkingFilter}</View>}
        {filtered.length === 0 ? (
          <EmptyState icon="file-text" title="No hay liquidaciones" />
        ) : filtered.map(s => (
          <ListRow
            key={s.id}
            onPress={() => navigate('settlement-detail', { id: s.id })}
            title={<View style={st.rowTitleWrap}><Text style={st.rowTitle}>{s.parking}</Text><Badge status={s.status} /></View>}
            subtitle={`${s.period} · ${s.reservations} reservas`}
            trailing={<Text style={st.totalText}>${s.total.toLocaleString()}</Text>}
          />
        ))}
      </Card>
    </Screen>
  )
}

export function SettlementDetailScreen() {
  const { params } = useNav()
  const [showPay, setShowPay] = useState(false)
  const [payMethod, setPayMethod] = useState('')

  const state = useAsync(() => settlementsApi.getById(String(params.id)), [params.id])

  if (state.status === 'loading') return <Screen><LoadingBlock /></Screen>
  if (state.status === 'error') return <Screen><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>

  const s = state.data
  const rows = [
    { label: 'Reservas completadas', value: `${s.reservations} reservas`, note: `× $${Math.round(s.commissions / s.reservations).toLocaleString()} promedio` },
    { label: 'Comisiones plataforma', value: `$${s.commissions.toLocaleString()}`, note: null },
    { label: 'Penalizaciones parking', value: `$${s.parkingPenalties.toLocaleString()}`, note: s.parkingPenalties > 0 ? 'Reservas no honradas' : null },
    { label: 'Ajustes', value: `${s.adjustments >= 0 ? '+' : ''}$${s.adjustments.toLocaleString()}`, note: null },
  ]

  return (
    <Screen>
      <View style={st.header}>
        <View style={st.rowTitleWrap}><Text style={st.detailTitle}>{s.parking}</Text><Badge status={s.status} /></View>
        <Text style={st.metaText}>{s.period} · {s.id}</Text>
      </View>

      <View style={st.actionsRow}>
        {s.status === 'PENDING' && <Btn variant="primary" size="sm" onPress={() => setShowPay(true)}>Marcar como pagada</Btn>}
        {s.status === 'DISPUTED' && <Btn variant="secondary" size="sm">Resolver disputa</Btn>}
      </View>

      <Card style={{ padding: 16, marginBottom: 12 }}>
        <Text style={st.sectionLabel}>Detalle de liquidación</Text>
        <View style={{ gap: 2 }}>
          {rows.map(row => (
            <View key={row.label} style={st.detailRow}>
              <View style={{ flex: 1 }}>
                <Text style={st.detailLabel}>{row.label}</Text>
                {row.note ? <Text style={st.metaText}>{row.note}</Text> : null}
              </View>
              <MonoId value={row.value} />
            </View>
          ))}
          <View style={[st.detailRow, { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 6, paddingTop: 12 }]}>
            <Text style={st.totalLabel}>TOTAL A COBRAR</Text>
            <Text style={st.totalBig}>${s.total.toLocaleString()}</Text>
          </View>
        </View>
      </Card>

      <ActionModal visible={showPay} onClose={() => setShowPay(false)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <Feather name="check-circle" size={18} color={colors.emerald} />
          <View>
            <Text style={st.modalTitle}>Marcar como pagada</Text>
            <Text style={st.metaText}>{s.id} · ${s.total.toLocaleString()}</Text>
          </View>
        </View>
        <View style={{ gap: 10 }}>
          <Text style={st.fieldLabelBlock}>Método de pago *</Text>
          <Select value={payMethod} onChange={setPayMethod} options={payMethods} />
        </View>
        <View style={st.modalActions}>
          <Btn variant="secondary" onPress={() => setShowPay(false)}>Cancelar</Btn>
          <Btn variant="primary" disabled={!payMethod} onPress={() => setShowPay(false)}>Confirmar pago</Btn>
        </View>
      </ActionModal>
    </Screen>
  )
}

const st = themedStyles(() => StyleSheet.create({
  statGrid: { gap: 10, marginBottom: 16 },
  statBox: { padding: 14, borderRadius: 8, borderWidth: 1 },
  statValue: { fontSize: 20, fontWeight: '700' },
  statLabel: { fontSize: 11, color: colors.mutedForeground, marginTop: 2 },

  filters: { flexDirection: 'row', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  parkingFilterRow: { paddingHorizontal: 14, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  rowTitle: { fontSize: 14, fontWeight: '600', color: colors.foreground },
  totalText: { fontSize: 13, fontWeight: '700', fontFamily: 'monospace', color: colors.emerald },
  metaText: { fontSize: 12, color: colors.mutedForeground },

  header: { marginBottom: 14 },
  detailTitle: { fontSize: 17, fontWeight: '700', color: colors.foreground },
  actionsRow: { flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap' },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },

  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: alpha(colors.border, 50) },
  detailLabel: { fontSize: 13, color: colors.foreground },
  totalLabel: { fontSize: 14, fontWeight: '700', color: colors.foreground },
  totalBig: { fontSize: 20, fontWeight: '700', fontFamily: 'monospace', color: colors.emerald },

  modalTitle: { fontSize: 14, fontWeight: '700', color: colors.foreground },
  fieldLabelBlock: { fontSize: 11, color: colors.mutedForeground },
  modalActions: { flexDirection: 'row', gap: 10, justifyContent: 'flex-end', marginTop: 16 },
}))
