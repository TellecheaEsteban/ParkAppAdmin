import { useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Screen, SectionHeader, Card, Badge, Btn, Input, LoadingBlock, ErrorBlock } from '../components'
import { commissionsApi } from '../api/admin.commissions.api'
import { parkingsApi, AdminParking } from '../api/admin.parkings.api'
import { useAsync } from '../hooks/useAsync'
import { colors, alpha } from '../theme'

export function CommissionsScreen() {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [newValue, setNewValue] = useState('')
  const [editReason, setEditReason] = useState('')

  const summaryState = useAsync(() => commissionsApi.summary(), [])
  const parkingsState = useAsync(() => parkingsApi.list(), [])

  if (summaryState.status === 'loading' || parkingsState.status === 'loading') {
    return <Screen><SectionHeader title="Comisiones" /><LoadingBlock /></Screen>
  }
  if (summaryState.status === 'error') {
    return <Screen><SectionHeader title="Comisiones" /><ErrorBlock message={summaryState.error} onRetry={summaryState.reload} /></Screen>
  }
  if (parkingsState.status === 'error') {
    return <Screen><SectionHeader title="Comisiones" /><ErrorBlock message={parkingsState.error} onRetry={parkingsState.reload} /></Screen>
  }

  const commissionSummary = summaryState.data
  const parkings: AdminParking[] = parkingsState.data
  const DEFAULT_COMMISSION = commissionSummary.defaultCommission

  return (
    <Screen>
      <SectionHeader title="Comisiones" subtitle="Configuración de comisiones por reserva completada" />

      <View style={c_.statGrid}>
        <Card style={c_.statCard}>
          <Text style={c_.statLabel}>Comisión estándar</Text>
          <Text style={[c_.statValue, { color: colors.blue }]}>${DEFAULT_COMMISSION}</Text>
          <Text style={c_.metaText}>por reserva completada</Text>
          <View style={{ marginTop: 10 }}><Btn variant="secondary" size="sm">Modificar default</Btn></View>
        </Card>
        <Card style={c_.statCard}>
          <Text style={c_.statLabel}>Comisiones — {commissionSummary.month}</Text>
          <Text style={[c_.statValue, { color: colors.emerald }]}>${commissionSummary.monthlyGenerated.toLocaleString('es-AR')}</Text>
          <Text style={c_.metaText}>{commissionSummary.monthlyReservations.toLocaleString('es-AR')} reservas completadas</Text>
        </Card>
        <Card style={c_.statCard}>
          <Text style={c_.statLabel}>Parkings con override</Text>
          <Text style={[c_.statValue, { color: colors.amber }]}>{commissionSummary.overrideParkingIds.length}</Text>
          <Text style={c_.metaText}>de {parkings.length} parkings activos</Text>
        </Card>
      </View>

      <Card>
        <View style={c_.listHeader}>
          <Text style={c_.listHeaderTitle}>Comisión por parking</Text>
          <Text style={c_.metaText}>Los parkings sin override usan la comisión estándar</Text>
        </View>
        {parkings.map(p => {
          const isOverride = p.commission !== DEFAULT_COMMISSION
          const isEditing = editingId === p.id
          return (
            <View key={p.id} style={c_.row}>
              <View style={c_.rowTop}>
                <Text style={c_.parkingName}>{p.name}</Text>
                <Badge status={p.status} />
                {isOverride && <View style={c_.overrideChip}><Text style={c_.overrideText}>override</Text></View>}
              </View>
              <Text style={c_.metaText}>{p.city} · {p.reservasMonth} reservas/mes</Text>

              {isEditing ? (
                <View style={c_.editRow}>
                  <Input value={newValue} onChangeText={setNewValue} placeholder="500" keyboardType="numeric" style={{ width: 90 }} />
                  <Input value={editReason} onChangeText={setEditReason} placeholder="Motivo..." style={{ flex: 1 }} />
                  <View style={c_.editActions}>
                    <Btn variant="primary" size="sm" disabled={!newValue || !editReason} onPress={() => setEditingId(null)}>Guardar</Btn>
                    <Btn variant="ghost" size="sm" onPress={() => setEditingId(null)}>Cancelar</Btn>
                  </View>
                </View>
              ) : (
                <View style={c_.valueRow}>
                  <Text style={[c_.commissionValue, { color: isOverride ? colors.amber : colors.blue }]}>${p.commission}</Text>
                  <Btn variant="secondary" size="sm" onPress={() => { setEditingId(p.id); setNewValue(String(p.commission)); setEditReason('') }}>
                    Modificar
                  </Btn>
                </View>
              )}
            </View>
          )
        })}
      </Card>
    </Screen>
  )
}

const c_ = StyleSheet.create({
  statGrid: { gap: 10, marginBottom: 16 },
  statCard: { padding: 16 },
  statLabel: { fontSize: 11, color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  statValue: { fontSize: 24, fontWeight: '700', fontFamily: 'monospace' },
  metaText: { fontSize: 11, color: colors.mutedForeground, marginTop: 2 },

  listHeader: { padding: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  listHeaderTitle: { fontSize: 13, fontWeight: '600', color: colors.foreground, marginBottom: 2 },

  row: { padding: 14, borderBottomWidth: 1, borderBottomColor: alpha(colors.border, 60), gap: 6 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  parkingName: { fontSize: 14, fontWeight: '600', color: colors.foreground },
  overrideChip: { borderWidth: 1, borderColor: alpha(colors.blue, 20), backgroundColor: alpha(colors.blue, 10), borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  overrideText: { fontSize: 9, color: colors.blue },

  valueRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  commissionValue: { fontSize: 18, fontWeight: '700', fontFamily: 'monospace' },

  editRow: { gap: 8, marginTop: 6 },
  editActions: { flexDirection: 'row', gap: 8 },
})
