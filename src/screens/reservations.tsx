import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { Screen, SectionHeader, Card, Badge, Btn, Input, Pagination, MonoId, ListRow, DetailField, EmptyState, LoadingBlock, ErrorBlock, ActionModal } from '../components'
import { reservationsApi, AdminReservation } from '../api/admin.reservations.api'
import { useAsync } from '../hooks/useAsync'
import { useParkingFilter } from '../hooks/useParkingFilter'
import { useNav } from '../nav'
import { colors, alpha, themedStyles } from '../theme'

/** Lowercase and strip accents so "sOfIA" matches "Sofía". */
const fold = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

// ---------------------------------------------------------------------------
// Time helpers. The API sends local "YYYY-MM-DD HH:mm" strings.
// ---------------------------------------------------------------------------
const pad = (n: number) => String(n).padStart(2, '0')
const ymdLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** "Hoy 14:00 → 16:00", "Mañana 09:30 → 11:00", "12/12 10:00 → 12:00". */
export function formatWindow(entrada: string, salida: string): string {
  const [day, from] = entrada.split(' ')
  const to = salida.split(' ')[1] ?? ''
  const today = new Date()
  const tomorrow = new Date(today.getTime() + 86_400_000)
  const label = day === ymdLocal(today) ? 'Hoy'
    : day === ymdLocal(tomorrow) ? 'Mañana'
    : day ? `${day.slice(8, 10)}/${day.slice(5, 7)}` : ''
  return `${label} ${from ?? ''} → ${to}`.trim()
}

export const isToday = (dateTime: string) => dateTime.slice(0, 10) === ymdLocal(new Date())

/** Reservation wording where it differs from the shared badge labels (ACTIVE = "Activo" for parkings). */
export const reservationLabel = (status: string) => (status === 'ACTIVE' ? 'En curso' : undefined)

export const money = (n: number) => `$${Math.round(n).toLocaleString('es-AR')}`

// ---------------------------------------------------------------------------
// Approve / reject, shared by Inicio, the Reservas list and the detail screen.
// ---------------------------------------------------------------------------
const REJECT_REASONS = ['No hay lugar disponible', 'Horario no disponible', 'Vehículo no admitido', 'Otro motivo']

function RejectModal({ target, busy, onCancel, onConfirm }: {
  target: AdminReservation | null
  busy: boolean
  onCancel: () => void
  onConfirm: (reason: string) => void
}) {
  const [reason, setReason] = useState(REJECT_REASONS[0])
  useEffect(() => { if (target) setReason(REJECT_REASONS[0]) }, [target])
  return (
    <ActionModal visible={target != null} onClose={onCancel}>
      <Text style={r_.modalTitle}>¿Rechazar la reserva?</Text>
      {target && <Text style={r_.metaText}>{target.user} · {target.vehicle} · {formatWindow(target.entradaPrevista, target.salidaPrevista)}</Text>}
      <Text style={[r_.sectionLabel, { marginTop: 16 }]}>Motivo</Text>
      <View style={{ gap: 8 }}>
        {REJECT_REASONS.map(rz => (
          <Pressable key={rz} onPress={() => setReason(rz)} style={[r_.reasonRow, reason === rz && r_.reasonRowActive]}>
            <Feather name={reason === rz ? 'check-circle' : 'circle'} size={16} color={reason === rz ? colors.primary : colors.mutedForeground} />
            <Text style={r_.reasonText}>{rz}</Text>
          </Pressable>
        ))}
      </View>
      <View style={r_.modalActions}>
        <Btn variant="secondary" style={{ flex: 1 }} onPress={onCancel}>Volver</Btn>
        <Btn variant="danger" style={{ flex: 1 }} disabled={busy} onPress={() => onConfirm(reason)}>{busy ? 'Rechazando…' : 'Rechazar'}</Btn>
      </View>
    </ActionModal>
  )
}

/**
 * Approve + reject with a confirm modal. `onChanged` runs after a successful
 * decision (reload the list). Render `modal` once in the screen.
 */
export function useReservationDecisions(onChanged: () => void) {
  const [busyId, setBusyId] = useState<string | null>(null)
  const [rejecting, setRejecting] = useState<AdminReservation | null>(null)

  const approve = async (id: string) => {
    setBusyId(id)
    try {
      await reservationsApi.approve(id)
      onChanged()
    } finally {
      setBusyId(null)
    }
  }

  const confirmReject = async (reason: string) => {
    if (!rejecting) return
    setBusyId(rejecting.id)
    try {
      await reservationsApi.reject(rejecting.id, reason)
      setRejecting(null)
      onChanged()
    } finally {
      setBusyId(null)
    }
  }

  const modal = (
    <RejectModal
      target={rejecting}
      busy={rejecting != null && busyId === rejecting.id}
      onCancel={() => setRejecting(null)}
      onConfirm={confirmReject}
    />
  )

  return { approve, reject: setRejecting, busyId, modal }
}

/** A pending request: who, when, and the two decisions as equal-width buttons. */
export function PendingReservationCard({ r, busy, onApprove, onReject, showParking = true }: {
  r: AdminReservation
  busy: boolean
  onApprove: () => void
  onReject: () => void
  showParking?: boolean
}) {
  const { navigate } = useNav()
  return (
    <View style={r_.pendingCard}>
      <Pressable onPress={() => navigate('reservation-detail', { id: r.id })} style={r_.pendingTop}>
        <View style={r_.avatar}><Feather name="user" size={16} color={colors.primary} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={r_.pendingName} numberOfLines={1}>{r.user}</Text>
          <Text style={r_.metaText} numberOfLines={1}>{r.vehicle}{showParking ? ` · ${r.parking}` : ''}</Text>
          <View style={r_.whenRow}>
            <Feather name="clock" size={12} color={colors.mutedForeground} />
            <Text style={r_.whenText}>{formatWindow(r.entradaPrevista, r.salidaPrevista)}</Text>
          </View>
        </View>
        <Text style={r_.pendingPrice}>{money(r.price)}</Text>
      </Pressable>
      <View style={r_.decisionRow}>
        <Btn variant="secondary" style={{ flex: 1 }} disabled={busy} onPress={onReject}>Rechazar</Btn>
        <Btn variant="primary" style={{ flex: 1 }} disabled={busy} onPress={onApprove}>{busy ? '…' : 'Aprobar'}</Btn>
      </View>
    </View>
  )
}

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------
export type FilterKey = 'pending' | 'upcoming' | 'active' | 'history' | 'all'
const FILTERS: { key: FilterKey; label: string; match: (s: string) => boolean }[] = [
  { key: 'pending', label: 'Pendientes', match: s => s === 'PENDING' },
  { key: 'upcoming', label: 'Próximas', match: s => s === 'CONFIRMED' },
  { key: 'active', label: 'En curso', match: s => s === 'ACTIVE' },
  { key: 'history', label: 'Historial', match: s => ['COMPLETED', 'CANCELLED', 'REJECTED', 'NO_SHOW', 'NOT_HONORED'].includes(s) },
  { key: 'all', label: 'Todas', match: () => true },
]

function FilterChips({ active, counts, onChange }: { active: FilterKey; counts: Record<FilterKey, number>; onChange: (k: FilterKey) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={r_.chipsRow}>
      {FILTERS.map(f => {
        const on = f.key === active
        return (
          <Pressable key={f.key} onPress={() => onChange(f.key)} style={[r_.chip, on && r_.chipActive]}>
            <Text style={[r_.chipText, on && r_.chipTextActive]}>{f.label}</Text>
            {f.key !== 'all' && counts[f.key] > 0 && (
              <View style={[r_.chipCount, on && r_.chipCountActive]}>
                <Text style={[r_.chipCountText, on && r_.chipCountTextActive]}>{counts[f.key]}</Text>
              </View>
            )}
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

/**
 * Filterable, paginated reservation list with approve/reject on pending ones:
 * the core shared by the "Reservas" tab (all of the caller's parkings, with a
 * picker) and the "Reservas" tab inside a single parking's detail.
 */
export function ReservationsList({
  reservations,
  onChanged,
  extraFilter,
  showParkingInSubtitle = true,
  lockedStatus,
  initialFilter,
}: {
  reservations: AdminReservation[]
  /** Called after an approve/reject so the caller reloads. */
  onChanged: () => void
  /** Rendered above the results, e.g. the "todos / un parking" picker. */
  extraFilter?: ReactNode
  /** The parking-detail tab already has that context — omit repeating the
   *  parking name in every row's subtitle there. */
  showParkingInSubtitle?: boolean
  /** Pre-filters to one status and hides the status chips. */
  lockedStatus?: string
  initialFilter?: FilterKey
}) {
  const { navigate } = useNav()
  const decisions = useReservationDecisions(onChanged)
  const [search, setSearch] = useState('')
  const counts = useMemo(() => {
    const c = { pending: 0, upcoming: 0, active: 0, history: 0, all: reservations.length } as Record<FilterKey, number>
    for (const r of reservations) for (const f of FILTERS) if (f.key !== 'all' && f.match(r.status)) c[f.key]++
    return c
  }, [reservations])
  // Land on what needs attention: pending requests first, then what's running.
  const [filter, setFilter] = useState<FilterKey>(initialFilter ?? (counts.pending > 0 ? 'pending' : 'active'))
  const [pageSize, setPageSize] = useState(25)
  const [page, setPage] = useState(1)

  // Any filter (or a page-size change) invalidates the current page.
  useEffect(() => {
    setPage(1)
  }, [search, filter, pageSize])

  const matcher = FILTERS.find(f => f.key === filter)!.match
  const q = fold(search.trim())
  const filtered = reservations.filter(r =>
    (fold(r.user).includes(q) || fold(r.vehicle).includes(q) || fold(r.id).includes(q)) &&
    (lockedStatus ? r.status === lockedStatus : matcher(r.status)),
  )

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize)

  return (
    <View style={{ gap: 12 }}>
      <Input placeholder="Buscar por nombre, patente o código…" value={search} onChangeText={setSearch} />
      {extraFilter}
      {!lockedStatus && <FilterChips active={filter} counts={counts} onChange={setFilter} />}

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={filter === 'pending' && !lockedStatus ? 'check-circle' : 'search'}
            title={lockedStatus ? 'Sin reservas no honradas'
              : search ? 'Sin resultados'
              : filter === 'pending' ? 'No hay reservas para aprobar'
              : 'No hay reservas acá'}
            message={filter === 'pending' && !search && !lockedStatus ? 'Cuando alguien pida un lugar, lo vas a ver acá para aceptarlo o rechazarlo.' : undefined}
          />
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {paged.map(res => res.status === 'PENDING' ? (
            <PendingReservationCard
              key={res.id}
              r={res}
              busy={decisions.busyId === res.id}
              onApprove={() => decisions.approve(res.id)}
              onReject={() => decisions.reject(res)}
              showParking={showParkingInSubtitle}
            />
          ) : (
            <Card key={res.id} style={{ overflow: 'hidden' }}>
              <ListRow
                onPress={() => navigate('reservation-detail', { id: res.id })}
                title={<View style={r_.rowTitleWrap}><Text style={r_.rowName} numberOfLines={1}>{res.user}</Text><Badge status={res.status} label={reservationLabel(res.status)} /></View>}
                subtitle={`${formatWindow(res.entradaPrevista, res.salidaPrevista)} · ${res.vehicle}${showParkingInSubtitle ? ` · ${res.parking}` : ''}`}
                trailing={<Text style={r_.priceText}>{money(res.price)}</Text>}
              />
            </Card>
          ))}
        </View>
      )}
      {filtered.length > pageSize && (
        <Card>
          <Pagination page={safePage} pageSize={pageSize} total={filtered.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
        </Card>
      )}
      {decisions.modal}
    </View>
  )
}

export function ReservationsScreen() {
  const { params } = useNav()
  const { parkingId, node: parkingFilter } = useParkingFilter()
  const state = useAsync(() => reservationsApi.list({ parkingId }), [parkingId])

  if (state.status === 'loading') return <Screen><SectionHeader title="Reservas" /><LoadingBlock /></Screen>
  if (state.status === 'error') return <Screen><SectionHeader title="Reservas" /><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>

  const pendingCount = state.data.filter(r => r.status === 'PENDING').length

  return (
    <Screen>
      <SectionHeader
        title="Reservas"
        subtitle={pendingCount > 0 ? `${pendingCount} pendiente${pendingCount > 1 ? 's' : ''} de aprobación` : 'Todo al día'}
      />
      <ReservationsList
        reservations={state.data}
        onChanged={state.reload}
        extraFilter={parkingFilter}
        initialFilter={params.filter as FilterKey | undefined}
      />
    </Screen>
  )
}

/**
 * The same list, already scoped to one parking (no "todos/uno" picker) —
 * used as the "Reservas" tab inside `ParkingDetailScreen`.
 */
export function ParkingReservationsTab({ parkingId }: { parkingId: string }) {
  const state = useAsync(() => reservationsApi.list({ parkingId }), [parkingId])

  if (state.status === 'loading') return <LoadingBlock />
  if (state.status === 'error') return <ErrorBlock message={state.error} onRetry={state.reload} />

  return <ReservationsList reservations={state.data} onChanged={state.reload} showParkingInSubtitle={false} />
}

/** "Penalizaciones" tab of a parking: its reservations that were not honored. */
export function ParkingNotHonoredTab({ parkingId }: { parkingId: string }) {
  const state = useAsync(() => reservationsApi.list({ parkingId }), [parkingId])

  if (state.status === 'loading') return <LoadingBlock />
  if (state.status === 'error') return <ErrorBlock message={state.error} onRetry={state.reload} />

  return (
    <ReservationsList
      reservations={state.data}
      onChanged={state.reload}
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

  const state = useAsync(() => reservationsApi.getById(String(params.id)), [params.id])
  const decisions = useReservationDecisions(() => state.reload())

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
        <View style={r_.rowTitleWrap}><MonoId value={r.id} /><Badge status={r.status} label={reservationLabel(r.status)} /></View>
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
          <>
            <Btn variant="secondary" style={{ flex: 1 }} disabled={approving} onPress={() => decisions.reject(r)}>
              Rechazar
            </Btn>
            <Btn variant="primary" style={{ flex: 1 }} disabled={approving} onPress={approve}>
              {approving ? 'Aprobando…' : 'Aprobar'}
            </Btn>
          </>
        )}
        {isActive && (
          <Btn variant="primary" size="sm" onPress={openComplete}>Completar reserva</Btn>
        )}
      </View>

      <Card style={{ padding: 16, marginBottom: 12 }}>
        <Text style={r_.sectionLabel}>Información de la reserva</Text>
        <View style={r_.fieldsWrap}>
          <DetailField label="Usuario" value={r.user} />
          <DetailField label="Parking" value={r.parking} />
          <DetailField label="Vehículo" value={r.vehicle} />
          <DetailField label="Estado" value={<Badge status={r.status} label={reservationLabel(r.status)} />} />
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
      {decisions.modal}
    </Screen>
  )
}

const r_ = themedStyles(() => StyleSheet.create({
  rowTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  rowName: { fontSize: 14, fontWeight: '600', color: colors.foreground, flexShrink: 1 },

  chipsRow: { gap: 8, paddingRight: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 14,
    borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.mutedForeground },
  chipTextActive: { color: colors.primaryForeground },
  chipCount: { minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: colors.muted, alignItems: 'center', justifyContent: 'center' },
  chipCountActive: { backgroundColor: alpha(colors.primaryForeground, 25) },
  chipCountText: { fontSize: 11, fontWeight: '700', color: colors.foreground },
  chipCountTextActive: { color: colors.primaryForeground },

  pendingCard: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: alpha(colors.amber, 45),
    borderRadius: 16, padding: 14, gap: 12,
  },
  pendingTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: alpha(colors.primary, 14), alignItems: 'center', justifyContent: 'center' },
  pendingName: { fontSize: 15, fontWeight: '700', color: colors.foreground },
  pendingPrice: { fontSize: 15, fontWeight: '700', color: colors.foreground },
  whenRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  whenText: { fontSize: 12, fontWeight: '600', color: colors.foreground },
  decisionRow: { flexDirection: 'row', gap: 10 },

  reasonRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  reasonRowActive: { borderColor: colors.primary, backgroundColor: alpha(colors.primary, 8) },
  reasonText: { fontSize: 14, color: colors.foreground },

  priceText: { fontSize: 14, fontWeight: '700', color: colors.foreground },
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
}))
