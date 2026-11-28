import { useEffect, useState, type ReactNode } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { Screen, SectionHeader, Card, Badge, Btn, Input, Select, Pagination, MonoId, ListRow, DetailField, EmptyState, LoadingBlock, ErrorBlock, ActionModal } from '../components'
import { reservationsApi, AdminReservation } from '../api/admin.reservations.api'
import { useAsync } from '../hooks/useAsync'
import { useParkingFilter } from '../hooks/useParkingFilter'
import { useNav } from '../nav'
import { colors, alpha } from '../theme'

/** Lowercase and strip accents so "sOfIA" matches "Sofía". */
const fold = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

/** Shared fetch + approve state for a (possibly parking-scoped) reservation list. */
function useReservationsWithApprove(parkingId?: string) {
  const [approvingId, setApprovingId] = useState<string | null>(null)
  const state = useAsync(() => reservationsApi.list({ parkingId }), [parkingId])

  const approve = async (id: string) => {
    setApprovingId(id)
    try {
      await reservationsApi.approve(id)
      state.reload()
    } finally {
      setApprovingId(null)
    }
  }

  return { ...state, approve, approvingId }
}

/**
 * Filterable, paginated reservation list + inline approve — the reusable
 * core shared by the top-level "Reservas" screen (all of the caller's
 * parkings, with a picker) and the "Reservas" tab inside a single parking's
 * detail (already scoped, no picker needed).
 */
export function ReservationsList({
  reservations,
  onApprove,
  approvingId,
  extraFilter,
  showParkingInSubtitle = true,
  lockedStatus,
}: {
  reservations: AdminReservation[]
  onApprove: (id: string) => void
  approvingId: string | null
  /** Rendered above the results, e.g. the "todos / un parking" picker. */
  extraFilter?: ReactNode
  /** The parking-detail tab already has that context — omit repeating the
   *  parking name in every row's subtitle there. */
  showParkingInSubtitle?: boolean
  /** Pre-filters to one status and hides the status picker. */
  lockedStatus?: string
}) {
  const { navigate } = useNav()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ACTIVE')
  const [pageSize, setPageSize] = useState(25)
  const [page, setPage] = useState(1)

  // Any filter (or a page-size change) invalidates the current page.
  useEffect(() => {
    setPage(1)
  }, [search, statusFilter, pageSize])

  const filtered = reservations.filter(r =>
    (fold(r.user).includes(fold(search.trim())) || fold(r.vehicle).includes(fold(search.trim()))) &&
    (lockedStatus ? r.status === lockedStatus : !statusFilter || r.status === statusFilter),
  )

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize)

  return (
    <Card>
      <View style={r_.filters}>
        <Input placeholder="Buscar por nombre o patente..." value={search} onChangeText={setSearch} style={{ flex: 1 }} />
        {!lockedStatus && <Select value={statusFilter} onChange={setStatusFilter} options={[
          { value: '', label: 'Todos' }, { value: 'PENDING', label: 'Pendientes' }, { value: 'CONFIRMED', label: 'Confirmadas' },
          { value: 'ACTIVE', label: 'Activas' }, { value: 'COMPLETED', label: 'Completadas' },
          { value: 'CANCELLED', label: 'Canceladas' }, { value: 'NO_SHOW', label: 'No-show' }, { value: 'NOT_HONORED', label: 'No honradas' },
        ]} />}
      </View>
      {extraFilter && <View style={r_.parkingFilterRow}>{extraFilter}</View>}
      {filtered.length === 0 ? (
        <EmptyState icon={lockedStatus ? "check-circle" : "search"} title={lockedStatus ? "Sin reservas no honradas" : "Sin resultados"} />
      ) : paged.map(res => (
        <ListRow
          key={res.id}
          onPress={() => navigate('reservation-detail', { id: res.id })}
          title={<View style={r_.rowTitleWrap}><MonoId value={res.id} /><Badge status={res.status} /></View>}
          subtitle={showParkingInSubtitle ? `${res.parking} · ${res.user} · ${res.vehicle}` : `${res.user} · ${res.vehicle}`}
          trailing={
            res.status === 'PENDING' ? (
              // Approve only for now — a "Rechazar" action belongs right next to
              // this once the backend supports a rejected/cancelled-by-admin
              // status (owners and employees will both need it).
              <Btn variant="primary" size="sm" disabled={approvingId === res.id} onPress={() => onApprove(res.id)}>
                {approvingId === res.id ? '…' : 'Aprobar'}
              </Btn>
            ) : (
              <Text style={r_.priceText}>${res.price.toLocaleString()}</Text>
            )
          }
        />
      ))}
      {filtered.length > 0 && (
        <Pagination page={safePage} pageSize={pageSize} total={filtered.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
      )}
    </Card>
  )
}

export function ReservationsScreen() {
  const { parkingId, node: parkingFilter } = useParkingFilter()
  const state = useReservationsWithApprove(parkingId)

  if (state.status === 'loading') return <Screen><SectionHeader title="Reservas" /><LoadingBlock /></Screen>
  if (state.status === 'error') return <Screen><SectionHeader title="Reservas" /><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>

  const pendingCount = state.data.filter(r => r.status === 'PENDING').length

  return (
    <Screen>
      <SectionHeader
        title="Reservas"
        subtitle={pendingCount > 0 ? `${pendingCount} pendiente${pendingCount > 1 ? 's' : ''} de aprobación` : 'Historial de reservas'}
      />
      <ReservationsList
        reservations={state.data}
        onApprove={state.approve}
        approvingId={state.approvingId}
        extraFilter={parkingFilter}
      />
    </Screen>
  )
}

/**
 * The same list, already scoped to one parking (no "todos/uno" picker) —
 * used as the "Reservas" tab inside `ParkingDetailScreen`.
 */
export function ParkingReservationsTab({ parkingId }: { parkingId: string }) {
  const state = useReservationsWithApprove(parkingId)

  if (state.status === 'loading') return <LoadingBlock />
  if (state.status === 'error') return <ErrorBlock message={state.error} onRetry={state.reload} />

  return (
    <ReservationsList
      reservations={state.data}
      onApprove={state.approve}
      approvingId={state.approvingId}
      showParkingInSubtitle={false}
    />
  )
}

/** "Penalizaciones" tab of a parking: its reservations that were not honored. */
export function ParkingNotHonoredTab({ parkingId }: { parkingId: string }) {
  const state = useReservationsWithApprove(parkingId)

  if (state.status === 'loading') return <LoadingBlock />
  if (state.status === 'error') return <ErrorBlock message={state.error} onRetry={state.reload} />

  return (
    <ReservationsList
      reservations={state.data}
      onApprove={state.approve}
      approvingId={state.approvingId}
      showParkingInSubtitle={false}
      lockedStatus="NOT_HONORED"
    />
  )
}

export function ReservationDetailScreen() {
  const { params } = useNav()
  const [approving, setApproving] = useState(false)
  const [showComplete, setShowComplete] = useState(false)
  const [completeError, setCompleteError] = useState<string | null>(null)
  const [completing, setCompleting] = useState(false)

  const state = useAsync(() => reservationsApi.getById(params.id), [params.id])

  if (state.status === 'loading') return <Screen><LoadingBlock /></Screen>
  if (state.status === 'error') return <Screen><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>

  const r = state.data
  const isProblematic = r.status === 'NOT_HONORED' || r.status === 'NO_SHOW'
  const isPending = r.status === 'PENDING'
  const isActive = r.status === 'ACTIVE'
  const visibleTimeline = r.timeline ?? []

  const approve = async () => {
    setApproving(true)
    try {
      await reservationsApi.approve(r.id)
      state.reload()
    } finally {
      setApproving(false)
    }
  }

  const openComplete = () => {
    setCompleteError(null)
    setShowComplete(true)
  }

  // The exit time is "now" — the backend's default when `salidaReal` is omitted.
  const complete = async () => {
    setCompleting(true)
    try {
      await reservationsApi.complete(r.id)
      setShowComplete(false)
      state.reload()
    } catch (e) {
      setCompleteError(e instanceof Error ? e.message : 'No se pudo completar la reserva.')
    } finally {
      setCompleting(false)
    }
  }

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

      {isPending && (
        <View style={[r_.alertBanner, { backgroundColor: alpha(colors.amber, 8), borderColor: alpha(colors.amber, 30) }]}>
          <Feather name="clock" size={16} color={colors.amber} />
          <View style={{ flex: 1 }}>
            <Text style={[r_.alertTitle, { color: colors.amber }]}>PENDIENTE DE APROBACIÓN</Text>
            <Text style={r_.metaText}>Confirmá la reserva para garantizar el lugar al usuario.</Text>
          </View>
        </View>
      )}

      <View style={r_.actionsRow}>
        {isPending && (
          <Btn variant="primary" size="sm" disabled={approving} onPress={approve}>
            {approving ? 'Aprobando…' : 'Aprobar reserva'}
          </Btn>
        )}
        {isActive && (
          <Btn variant="primary" size="sm" onPress={openComplete}>Completar reserva</Btn>
        )}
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
      </Card>

      <ActionModal visible={showComplete} onClose={() => setShowComplete(false)}>
        <Text style={r_.modalTitle}>¿Estás seguro que quieres completar la reserva del vehículo '{r.vehicle}'?</Text>
        {completeError && <Text style={r_.error}>{completeError}</Text>}
        <View style={r_.modalActions}>
          <Btn variant="secondary" onPress={() => setShowComplete(false)}>Cancelar</Btn>
          <Btn variant="primary" disabled={completing} onPress={complete}>{completing ? 'Completando…' : 'Completar'}</Btn>
        </View>
      </ActionModal>
    </Screen>
  )
}

const r_ = StyleSheet.create({
  filters: { flexDirection: 'row', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  parkingFilterRow: { paddingHorizontal: 14, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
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

  modalTitle: { fontSize: 14, fontWeight: '700', color: colors.foreground, marginBottom: 4 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 16 },
  error: { fontSize: 11, color: colors.red, marginTop: 4 },

  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
})
