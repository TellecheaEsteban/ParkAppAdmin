import { useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Feather } from '@expo/vector-icons'
import {
  Screen, SectionHeader, Card, Badge, Btn, Input, Select, Tabs, MonoId, ListRow,
  DetailField, ActionModal, EmptyState, LoadingBlock, ErrorBlock,
} from '../components'
import { usersApi } from '../api/admin.users.api'
import { useAsync } from '../hooks/useAsync'
import { useNav } from '../nav'
import { colors, alpha } from '../theme'

const blockReasons = [
  { value: '', label: 'Seleccionar motivo' },
  { value: 'Comportamiento fraudulento', label: 'Comportamiento fraudulento' },
  { value: 'Múltiples no-shows', label: 'Múltiples no-shows' },
  { value: 'Disputas frecuentes', label: 'Disputas frecuentes' },
  { value: 'Solicitud del usuario', label: 'Solicitud del usuario' },
  { value: 'Otro', label: 'Otro' },
]

export function UsersScreen() {
  const { navigate } = useNav()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const state = useAsync(() => usersApi.list(), [])

  if (state.status === 'loading') return <Screen><SectionHeader title="Usuarios" /><LoadingBlock /></Screen>
  if (state.status === 'error') return <Screen><SectionHeader title="Usuarios" /><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>

  const users = state.data
  const filtered = users.filter(u =>
    (u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase())) &&
    (!statusFilter || u.status === statusFilter),
  )

  return (
    <Screen>
      <SectionHeader title="Usuarios" subtitle={`${users.length} usuarios registrados`} />
      <Card>
        <View style={u_.filters}>
          <Input placeholder="Buscar por nombre o email..." value={search} onChangeText={setSearch} style={{ flex: 1 }} />
          <Select value={statusFilter} onChange={setStatusFilter} options={[
            { value: '', label: 'Todos' }, { value: 'ACTIVE', label: 'Activos' },
            { value: 'SUSPENDED', label: 'Suspendidos' }, { value: 'BLOCKED', label: 'Bloqueados' },
          ]} />
        </View>
        {filtered.length === 0 ? (
          <EmptyState icon="search" title="Sin resultados" />
        ) : filtered.map(user => (
          <ListRow
            key={user.id}
            onPress={() => navigate('user-detail', { id: user.id })}
            title={<View style={u_.rowTitleWrap}><Text style={u_.rowTitle}>{user.name}</Text><Badge status={user.status} /></View>}
            subtitle={`${user.email} · ${user.reservas} reservas${user.noShows > 0 ? ` · ${user.noShows} no-shows` : ''}`}
          />
        ))}
      </Card>
    </Screen>
  )
}

export function UserDetailScreen() {
  const { params } = useNav()
  const [tab, setTab] = useState('Resumen')
  const [showBlock, setShowBlock] = useState(false)
  const [blockReason, setBlockReason] = useState('')

  const userState = useAsync(() => usersApi.getById(params.id), [params.id])
  const reservationsState = useAsync(() => usersApi.getReservations(params.id), [params.id])

  if (userState.status === 'loading') return <Screen><LoadingBlock /></Screen>
  if (userState.status === 'error') return <Screen><ErrorBlock message={userState.error} onRetry={userState.reload} /></Screen>

  const user = userState.data
  const recentReservations = reservationsState.status === 'success' ? reservationsState.data : []

  return (
    <Screen>
      <View style={u_.headerRow}>
        <View style={u_.avatar}><Text style={u_.avatarText}>{user.name.charAt(0)}</Text></View>
        <View style={{ flex: 1 }}>
          <View style={u_.rowTitleWrap}><Text style={u_.detailTitle}>{user.name}</Text><Badge status={user.status} /></View>
          <Text style={u_.metaText}>{user.email}</Text>
          <Text style={u_.metaText}>{user.phone}</Text>
          <MonoId value={user.id} />
        </View>
      </View>

      <View style={u_.actionsRow}>
        {user.status === 'ACTIVE' && <Btn variant="danger" size="sm" onPress={() => setShowBlock(true)}>Suspender</Btn>}
        {(user.status === 'SUSPENDED' || user.status === 'BLOCKED') && <Btn variant="primary" size="sm">Reactivar</Btn>}
        <Btn variant="secondary" size="sm">Agregar nota</Btn>
      </View>

      <Tabs tabs={['Resumen', 'Reservas', 'Penalizaciones', 'Actividad', 'Notas internas']} active={tab} onChange={setTab} />

      {tab === 'Resumen' && (
        <View style={{ gap: 12 }}>
          <View style={u_.statGrid}>
            <View style={[u_.statBox, { backgroundColor: alpha(colors.blue, 6), borderColor: alpha(colors.blue, 20) }]}>
              <Text style={[u_.statCount, { color: colors.blue }]}>{user.reservas}</Text>
              <Text style={u_.statLabel}>Reservas</Text>
            </View>
            <View style={[u_.statBox, { backgroundColor: alpha(user.noShows > 3 ? colors.red : colors.amber, 6), borderColor: alpha(user.noShows > 3 ? colors.red : colors.amber, 20) }]}>
              <Text style={[u_.statCount, { color: user.noShows > 3 ? colors.red : colors.amber }]}>{user.noShows}</Text>
              <Text style={u_.statLabel}>No-shows</Text>
            </View>
            <View style={[u_.statBox, { backgroundColor: alpha(user.penalties > 0 ? colors.amber : colors.emerald, 6), borderColor: alpha(user.penalties > 0 ? colors.amber : colors.emerald, 20) }]}>
              <Text style={[u_.statCount, { color: user.penalties > 0 ? colors.amber : colors.emerald }]}>{user.penalties}</Text>
              <Text style={u_.statLabel}>Penalizaciones</Text>
            </View>
            <View style={[u_.statBox, { backgroundColor: alpha(colors.accent, 6), borderColor: alpha(colors.accent, 20) }]}>
              <Text style={[u_.statCount, { color: colors.accent }]}>{user.vehicles.length}</Text>
              <Text style={u_.statLabel}>Vehículos</Text>
            </View>
          </View>

          {user.noShows >= 3 && (
            <View style={u_.warningBanner}>
              <Feather name="alert-triangle" size={13} color={colors.amber} />
              <Text style={u_.warningText}>Usuario con {user.noShows} no-shows registrados. Revisar comportamiento.</Text>
            </View>
          )}

          <Card style={{ padding: 16 }}>
            <Text style={u_.sectionLabel}>Datos del usuario</Text>
            <View style={u_.fieldsWrap}>
              <DetailField label="Nombre completo" value={user.name} />
              <DetailField label="Email" value={user.email} />
              <DetailField label="Teléfono" value={user.phone} />
              <DetailField label="Fecha de registro" value={user.createdAt} />
            </View>
            <Text style={[u_.sectionLabel, { marginTop: 8 }]}>Vehículos registrados</Text>
            <View style={{ gap: 8 }}>
              {user.vehicles.map(v => (
                <View key={v.plate} style={u_.vehicleRow}>
                  <Feather name="truck" size={15} color={colors.mutedForeground} />
                  <View>
                    <MonoId value={v.plate} />
                    <Text style={u_.metaText}>{v.brand} {v.model} · {v.type}</Text>
                  </View>
                </View>
              ))}
            </View>
          </Card>
        </View>
      )}

      {tab === 'Reservas' && (
        <Card>
          {reservationsState.status === 'loading' && <LoadingBlock />}
          {reservationsState.status === 'error' && <ErrorBlock message={reservationsState.error} onRetry={reservationsState.reload} />}
          {reservationsState.status === 'success' && (recentReservations.length === 0 ? (
            <EmptyState icon="calendar" title="Sin reservas" message="Este usuario todavía no hizo reservas." />
          ) : recentReservations.map(r => (
            <ListRow
              key={r.id}
              title={<View style={u_.rowTitleWrap}><Text style={u_.rowTitle}>{r.id}</Text><Badge status={r.status} /></View>}
              subtitle={`${r.parking} · ${r.entradaPrevista.split(' ')[0]}`}
              trailing={<Text style={u_.amountText}>${r.price.toLocaleString()}</Text>}
            />
          )))}
        </Card>
      )}

      {tab !== 'Resumen' && tab !== 'Reservas' && (
        <Card style={{ padding: 40, alignItems: 'center' }}><Text style={u_.metaText}>Vista {tab} disponible próximamente</Text></Card>
      )}

      <ActionModal visible={showBlock} onClose={() => setShowBlock(false)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <View style={[u_.modalIcon, { backgroundColor: alpha(colors.red, 15) }]}><Feather name="alert-triangle" size={16} color={colors.red} /></View>
          <View>
            <Text style={u_.modalTitle}>Suspender usuario</Text>
            <Text style={u_.metaText}>{user.name} · {user.email}</Text>
          </View>
        </View>
        <Text style={u_.fieldLabelBlock}>Motivo *</Text>
        <Select value={blockReason} onChange={setBlockReason} options={blockReasons} />
        <View style={u_.modalActions}>
          <Btn variant="secondary" onPress={() => setShowBlock(false)}>Cancelar</Btn>
          <Btn variant="danger" disabled={!blockReason} onPress={() => setShowBlock(false)}>Confirmar suspensión</Btn>
        </View>
      </ActionModal>
    </Screen>
  )
}

const u_ = StyleSheet.create({
  filters: { flexDirection: 'row', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  rowTitle: { fontSize: 14, fontWeight: '600', color: colors.foreground },
  amountText: { fontSize: 13, fontFamily: 'monospace', color: colors.foreground },

  headerRow: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: alpha(colors.primary, 20), alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 18, fontWeight: '700', color: colors.primary },
  detailTitle: { fontSize: 17, fontWeight: '700', color: colors.foreground },
  metaText: { fontSize: 12, color: colors.mutedForeground },
  actionsRow: { flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap' },

  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statBox: { flexGrow: 1, flexBasis: '47%', padding: 14, borderRadius: 8, borderWidth: 1 },
  statCount: { fontSize: 20, fontWeight: '700' },
  statLabel: { fontSize: 11, color: colors.mutedForeground, marginTop: 2 },

  warningBanner: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: alpha(colors.amber, 25), backgroundColor: alpha(colors.amber, 6) },
  warningText: { flex: 1, fontSize: 12, color: colors.amber },

  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },
  fieldsWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  vehicleRow: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 10, borderRadius: 6, borderWidth: 1, borderColor: colors.border, backgroundColor: alpha(colors.muted, 60) },

  modalIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  modalTitle: { fontSize: 14, fontWeight: '700', color: colors.foreground },
  fieldLabelBlock: { fontSize: 11, color: colors.mutedForeground, marginBottom: 6 },
  modalActions: { flexDirection: 'row', gap: 10, justifyContent: 'flex-end', marginTop: 16 },
})
