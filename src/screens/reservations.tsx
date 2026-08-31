import { useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { Screen, SectionHeader, Card, Badge, Btn, Input, Select, MonoId, ListRow, DetailField, EmptyState, LoadingBlock, ErrorBlock } from '../components'
import { reservationsApi } from '../api/admin.reservations.api'
import { useAsync } from '../hooks/useAsync'
import { useNav } from '../nav'
import { colors, alpha } from '../theme'

export function ReservationsScreen() {
  const { navigate } = useNav()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const state = useAsync(() => reservationsApi.list(), [])

  if (state.status === 'loading') return <Screen><SectionHeader title="Reservas" /><LoadingBlock /></Screen>
  if (state.status === 'error') return <Screen><SectionHeader title="Reservas" /><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>

  const reservations = state.data
  const filtered = reservations.filter(r =>
    (r.id.includes(search) || r.user.toLowerCase().includes(search.toLowerCase()) || r.parking.toLowerCase().includes(search.toLowerCase())) &&
    (!statusFilter || r.status === statusFilter),
  )

  return (
    <Screen>
      <SectionHeader title="Reservas" subtitle="Historial global de reservas de la plataforma" />
      <Card>
        <View style={r_.filters}>
          <Input placeholder="Buscar por ID, usuario o parking..." value={search} onChangeText={setSearch} style={{ flex: 1 }} />
          <Select value={statusFilter} onChange={setStatusFilter} options={[
            { value: '', label: 'Todos' }, { value: 'ACTIVE', label: 'Activas' }, { value: 'COMPLETED', label: 'Completadas' },
            { value: 'CANCELLED', label: 'Canceladas' }, { value: 'NO_SHOW', label: 'No-show' }, { value: 'NOT_HONORED', label: 'No honradas' },
          ]} />
        </View>
        {filtered.length === 0 ? (
          <EmptyState icon="search" title="Sin resultados" />
        ) : filtered.map(res => (
          <ListRow
            key={res.id}
            onPress={() => navigate('reservation-detail', { id: res.id })}
            title={<View style={r_.rowTitleWrap}><MonoId value={res.id} /><Badge status={res.status} /></View>}
            subtitle={`${res.parking} · ${res.user} · ${res.vehicle}`}
            trailing={<Text style={r_.priceText}>${res.price.toLocaleString()}</Text>}
          />
        ))}
      </Card>
    </Screen>
  )
}

export function ReservationDetailScreen() {
  const { params } = useNav()

  const state = useAsync(() => reservationsApi.getById(params.id), [params.id])

  if (state.status === 'loading') return <Screen><LoadingBlock /></Screen>
  if (state.status === 'error') return <Screen><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>

  const r = state.data
  const isProblematic = r.status === 'NOT_HONORED' || r.status === 'NO_SHOW'
  const visibleTimeline = r.timeline ?? []

  return (
    <Screen>
      {isProblematic && (
        <View style={[r_.alertBanner, { backgroundColor: alpha(r.status === 'NOT_HONORED' ? colors.red : colors.orange, 8), borderColor: alpha(r.status === 'NOT_HONORED' ? colors.red : colors.orange, 30) }]}>
          <Feather name="alert-triangle" size={16} color={r.status === 'NOT_HONORED' ? colors.red : colors.orange} />
          <View style={{ flex: 1 }}>
            <Text style={[r_.alertTitle, { color: r.status === 'NOT_HONORED' ? colors.red : colors.orange }]}>
              {r.status === 'NOT_HONORED' ? 'RESERVA NO HONRADA' : 'NO-SHOW REGISTRADO'}
            </Text>
            <Text style={r_.metaText}>
              {r.status === 'NOT_HONORED' ? `${r.parking} no pudo garantizar el lugar al usuario.` : 'El usuario no se presentó en el tiempo establecido.'}
            </Text>
          </View>
        </View>
      )}

      <View style={r_.header}>
        <View style={r_.rowTitleWrap}><MonoId value={r.id} /><Badge status={r.status} /></View>
        <Text style={r_.metaText}>{r.parking} · {r.user}</Text>
      </View>

      <View style={r_.actionsRow}>
        <Btn variant="secondary" size="sm">Agregar nota</Btn>
        {isProblematic && <Btn variant="primary" size="sm">Crear incidencia</Btn>}
      </View>

      <Card style={{ padding: 16, marginBottom: 12 }}>
        <Text style={r_.sectionLabel}>Información de la reserva</Text>
        <View style={r_.fieldsWrap}>
          <DetailField label="Usuario" value={r.user} />
          <DetailField label="Parking" value={r.parking} />
          <DetailField label="Vehículo" value={r.vehicle} />
          <DetailField label="Estado" value={<Badge status={r.status} />} />
          <DetailField label="Entrada prevista" value={r.entradaPrevista.split(' ')[1]} />
          <DetailField label="Salida prevista" value={r.salidaPrevista.split(' ')[1]} />
          <DetailField label="Entrada real" value={r.entradaReal?.split(' ')[1] ?? '—'} />
          <DetailField label="Salida real" value={r.salidaReal?.split(' ')[1] ?? '—'} />
          <DetailField label="Precio" value={`$${r.price.toLocaleString()}`} />
          <DetailField label="Comisión" value={`$${r.commission.toLocaleString()}`} />
        </View>
      </Card>

      <Card style={{ padding: 16, marginBottom: 12 }}>
        <Text style={r_.sectionLabel}>Timeline de eventos</Text>
        <View style={{ gap: 12 }}>
          {visibleTimeline.map((t, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
              <Feather name="check-circle" size={13} color={colors.emerald} style={{ marginTop: 1 }} />
              <View>
                <Text style={r_.timelineEvent}>{t.event}</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
                  <MonoId value={t.time} />
                  <View style={r_.originChip}><Text style={r_.originText}>{t.origin}</Text></View>
                </View>
              </View>
            </View>
          ))}
          {r.status !== 'COMPLETED' && (
            <View style={{ flexDirection: 'row', gap: 10, opacity: 0.4 }}>
              <Feather name="x-circle" size={13} color={colors.mutedForeground} />
              <Text style={r_.metaText}>Reserva no completada</Text>
            </View>
          )}
        </View>
      </Card>

      <Card style={{ padding: 14 }}>
        <View style={r_.priceRow}>
          <Text style={r_.metaText}>Precio final</Text>
          <MonoId value={`$${r.price.toLocaleString()}`} />
        </View>
        <View style={r_.priceRow}>
          <Text style={r_.metaText}>Comisión plataforma</Text>
          <Text style={[r_.priceText, { color: colors.blue, fontSize: 12 }]}>${r.commission.toLocaleString()}</Text>
        </View>
      </Card>
    </Screen>
  )
}

const r_ = StyleSheet.create({
  filters: { flexDirection: 'row', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  priceText: { fontSize: 13, fontFamily: 'monospace', color: colors.foreground },
  metaText: { fontSize: 12, color: colors.mutedForeground },

  alertBanner: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: 8, borderWidth: 1, marginBottom: 14 },
  alertTitle: { fontSize: 13, fontWeight: '700' },

  header: { marginBottom: 14 },
  actionsRow: { flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap' },

  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },
  fieldsWrap: { flexDirection: 'row', flexWrap: 'wrap' },

  timelineEvent: { fontSize: 12, fontWeight: '600', color: colors.foreground },
  originChip: { backgroundColor: colors.muted, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 },
  originText: { fontSize: 9, color: colors.mutedForeground },

  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
})
