import { useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { Screen, SectionHeader, Card, Badge, Btn, Input, Select, MonoId, ListRow, DetailField, EmptyState, LoadingBlock, ErrorBlock } from '../components'
import { incidentsApi } from '../api/admin.incidents.api'
import { useAsync } from '../hooks/useAsync'
import { useParkingFilter } from '../hooks/useParkingFilter'
import { useNav } from '../nav'
import { colors, alpha, themedStyles } from '../theme'

const typeLabels: Record<string, string> = {
  RESERVATION_NOT_HONORED: 'Reserva no honrada', NO_SHOW_DISPUTED: 'No-show disputado',
  PRICE_DISPUTE: 'Disputa de precio', QR_PROBLEM: 'Problema de QR', CHECKIN_ERROR: 'Error de check-in',
}

export function IncidentsScreen() {
  const { navigate } = useNav()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const { parkingId, node: parkingFilter } = useParkingFilter()

  const state = useAsync(() => incidentsApi.list({ parkingId }), [parkingId])

  if (state.status === 'loading') return <Screen><SectionHeader title="Incidencias" /><LoadingBlock /></Screen>
  if (state.status === 'error') return <Screen><SectionHeader title="Incidencias" /><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>

  const incidents = state.data
  const filtered = incidents.filter(i =>
    (i.id.includes(search) || i.user.toLowerCase().includes(search.toLowerCase())) &&
    (!statusFilter || i.status === statusFilter),
  )
  const openCount = incidents.filter(i => i.status === 'OPEN').length
  const highPriority = incidents.filter(i => i.priority === 'HIGH' && i.status !== 'RESOLVED' && i.status !== 'CLOSED').length

  return (
    <Screen>
      <SectionHeader title="Incidencias" subtitle="Seguimiento de problemas operativos" />

      <View style={i_.statGrid}>
        <View style={[i_.statBox, { backgroundColor: alpha(colors.amber, 6), borderColor: alpha(colors.amber, 20) }]}>
          <Text style={[i_.statCount, { color: colors.amber }]}>{openCount}</Text>
          <Text style={i_.statLabel}>Abiertas</Text>
        </View>
        <View style={[i_.statBox, { backgroundColor: alpha(colors.red, 6), borderColor: alpha(colors.red, 20) }]}>
          <Text style={[i_.statCount, { color: colors.red }]}>{highPriority}</Text>
          <Text style={i_.statLabel}>Alta prioridad</Text>
        </View>
        <View style={[i_.statBox, { backgroundColor: alpha(colors.blue, 6), borderColor: alpha(colors.blue, 20) }]}>
          <Text style={[i_.statCount, { color: colors.blue }]}>{incidents.filter(x => x.status === 'IN_PROGRESS').length}</Text>
          <Text style={i_.statLabel}>En progreso</Text>
        </View>
        <View style={[i_.statBox, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Text style={[i_.statCount, { color: colors.foreground }]}>{incidents.length}</Text>
          <Text style={i_.statLabel}>Total</Text>
        </View>
      </View>

      <Card>
        <View style={i_.filters}>
          <Input placeholder="Buscar por ID o usuario..." value={search} onChangeText={setSearch} style={{ flex: 1 }} />
          <Select value={statusFilter} onChange={setStatusFilter} options={[
            { value: '', label: 'Todos' }, { value: 'OPEN', label: 'Abiertas' }, { value: 'IN_PROGRESS', label: 'En progreso' },
            { value: 'RESOLVED', label: 'Resueltas' }, { value: 'CLOSED', label: 'Cerradas' },
          ]} />
        </View>
        {parkingFilter && <View style={i_.parkingFilterRow}>{parkingFilter}</View>}
        {filtered.length === 0 ? (
          <EmptyState icon="check-circle" title="No hay incidencias" />
        ) : filtered.map(inc => (
          <ListRow
            key={inc.id}
            onPress={() => navigate('incident-detail', { id: inc.id })}
            title={<View style={i_.rowTitleWrap}><MonoId value={inc.id} /><Badge status={inc.priority} /><Badge status={inc.status} /></View>}
            subtitle={`${typeLabels[inc.type] ?? inc.type} · ${inc.assignee ?? 'Sin asignar'}`}
          />
        ))}
      </Card>
    </Screen>
  )
}

export function IncidentDetailScreen() {
  const { params } = useNav()
  const [note, setNote] = useState('')

  const state = useAsync(() => incidentsApi.getById(String(params.id)), [params.id])

  if (state.status === 'loading') return <Screen><LoadingBlock /></Screen>
  if (state.status === 'error') return <Screen><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>

  const inc = state.data
  const history = inc.history ?? []

  return (
    <Screen>
      <View style={i_.header}>
        <View style={i_.rowTitleWrap}><MonoId value={inc.id} /><Badge status={inc.status} /><Badge status={inc.priority} /></View>
        <Text style={i_.metaText}>{typeLabels[inc.type] ?? inc.type}</Text>
      </View>

      <View style={i_.actionsRow}>
        <Btn variant="secondary" size="sm">Cambiar prioridad</Btn>
        <Btn variant="secondary" size="sm">Asignar</Btn>
        {inc.status !== 'RESOLVED' && inc.status !== 'CLOSED' && <Btn variant="primary" size="sm">Resolver</Btn>}
      </View>

      <Card style={{ padding: 16, marginBottom: 12 }}>
        <Text style={i_.sectionLabel}>Detalles</Text>
        <View style={i_.fieldsWrap}>
          <DetailField label="Tipo" value={typeLabels[inc.type] ?? inc.type} />
          <DetailField label="Reserva relacionada" value={<MonoId value={inc.reservation} />} />
          <DetailField label="Usuario afectado" value={inc.user} />
          <DetailField label="Parking" value={inc.parking} />
          <DetailField label="Asignado a" value={inc.assignee ?? 'Sin asignar'} />
          <DetailField label="Creada" value={inc.createdAt} />
        </View>
      </Card>

      <Card style={{ padding: 16, marginBottom: 12 }}>
        <Text style={i_.sectionLabel}>Historial</Text>
        <View style={{ gap: 12 }}>
          {history.map((h, idx) => (
            <View key={idx} style={{ flexDirection: 'row', gap: 10 }}>
              <View style={i_.historyIcon}><Feather name="user" size={11} color={colors.blue} /></View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <Text style={i_.historyUser}>{h.user}</Text>
                  <MonoId value={h.time} />
                </View>
                <Text style={i_.metaText}>{h.action}</Text>
              </View>
            </View>
          ))}
        </View>
        <View style={i_.noteBox}>
          <Text style={i_.fieldLabelBlock}>Agregar nota interna</Text>
          <Input placeholder="Escribe una nota..." value={note} onChangeText={setNote} />
          <View style={{ alignItems: 'flex-end', marginTop: 8 }}>
            <Btn variant="primary" size="sm" disabled={!note.trim()}>Guardar nota</Btn>
          </View>
        </View>
      </Card>

      <Card style={{ padding: 16, gap: 8 }}>
        <Text style={i_.sectionLabel}>Acciones</Text>
        <Btn variant="secondary" size="sm">Solicitar info al usuario</Btn>
        <Btn variant="secondary" size="sm">Solicitar info al parking</Btn>
        <Btn variant="secondary" size="sm">Crear penalización</Btn>
        {inc.status !== 'RESOLVED' && <Btn variant="primary" size="sm">Marcar como resuelta</Btn>}
        <View style={i_.slaRow}>
          <Feather name="clock" size={13} color={colors.amber} />
          <Text style={{ fontSize: 13, color: colors.amber }}>3h 22m transcurridas</Text>
        </View>
        <Text style={i_.metaText}>Límite: 8h para prioridad Alta</Text>
      </Card>
    </Screen>
  )
}

const i_ = themedStyles(() => StyleSheet.create({
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  statBox: { flexGrow: 1, flexBasis: '47%', padding: 14, borderRadius: 8, borderWidth: 1 },
  statCount: { fontSize: 20, fontWeight: '700' },
  statLabel: { fontSize: 11, color: colors.mutedForeground, marginTop: 2 },

  filters: { flexDirection: 'row', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  parkingFilterRow: { paddingHorizontal: 14, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  metaText: { fontSize: 12, color: colors.mutedForeground },

  header: { marginBottom: 6 },
  actionsRow: { flexDirection: 'row', gap: 8, marginVertical: 14, flexWrap: 'wrap' },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },
  fieldsWrap: { flexDirection: 'row', flexWrap: 'wrap' },

  historyIcon: { width: 24, height: 24, borderRadius: 12, backgroundColor: alpha(colors.blue, 15), alignItems: 'center', justifyContent: 'center' },
  historyUser: { fontSize: 12, fontWeight: '600', color: colors.foreground },

  noteBox: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  fieldLabelBlock: { fontSize: 11, color: colors.mutedForeground, marginBottom: 6 },

  slaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
}))
