// Inicio: the owner's dashboard. What needs a decision now (pending requests,
// approved or rejected right here), today's numbers, and what's coming in or
// running. Everything comes from one reservations call, computed client-side.
import { View, Text, StyleSheet, Pressable } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { Screen, Card, EmptyState, Btn, LoadingBlock, ErrorBlock } from '../components'
import { reservationsApi, AdminReservation } from '../api/admin.reservations.api'
import { useAsync } from '../hooks/useAsync'
import { useParkingFilter } from '../hooks/useParkingFilter'
import { useOwnParkingsShape } from '../hooks/useOwnParkingsShape'
import { useAuth } from '../auth/context'
import { useNav } from '../nav'
import { colors, alpha, themedStyles } from '../theme'
import { PendingReservationCard, useReservationDecisions, formatWindow, isToday, money } from './reservations'

const MAX_PENDING = 3
const MAX_ROWS = 4

const todayLabel = () => {
  const s = new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches'
}

function StatTile({ icon, label, value, tone, onPress }: {
  icon: keyof typeof Feather.glyphMap; label: string; value: string; tone: string; onPress?: () => void
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [h_.tile, pressed && { opacity: 0.85 }]}>
      <View style={[h_.tileIcon, { backgroundColor: alpha(tone, 14) }]}>
        <Feather name={icon} size={16} color={tone} />
      </View>
      <Text style={h_.tileValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={h_.tileLabel} numberOfLines={2}>{label}</Text>
    </Pressable>
  )
}

function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={h_.sectionRow}>
      <Text style={h_.sectionTitle}>{title}</Text>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <Text style={h_.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

function ReservationLine({ r, right }: { r: AdminReservation; right: string }) {
  const { navigate } = useNav()
  return (
    <Pressable onPress={() => navigate('reservation-detail', { id: r.id })} style={({ pressed }) => [h_.line, pressed && { backgroundColor: colors.muted }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={h_.lineTitle} numberOfLines={1}>{r.user}</Text>
        <Text style={h_.lineSub} numberOfLines={1}>{r.vehicle} · {r.parking}</Text>
      </View>
      <Text style={h_.lineRight}>{right}</Text>
      <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
    </Pressable>
  )
}

export function HomeScreen() {
  const { principal } = useAuth()
  const { reset } = useNav()
  const shape = useOwnParkingsShape(principal.id)
  const { parkingId, node: parkingFilter } = useParkingFilter()
  const state = useAsync(() => reservationsApi.list({ parkingId }), [parkingId])
  const decisions = useReservationDecisions(() => state.reload())

  const firstName = principal.name.split(' ')[0]

  if (state.status === 'loading') return <Screen><LoadingBlock /></Screen>
  if (state.status === 'error') return <Screen><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>

  if (shape.shape?.kind === 'empty') {
    return (
      <Screen>
        <Text style={h_.hello}>{greeting()}, {firstName}</Text>
        <Card style={{ marginTop: 16 }}>
          <EmptyState
            icon="map-pin"
            title="Sumá tu primera cochera"
            message="Cargá tu estacionamiento para empezar a recibir reservas."
            action={<Btn onPress={() => reset('parkings')}>Agregar cochera</Btn>}
          />
        </Card>
      </Screen>
    )
  }

  const all = state.data
  const pending = all.filter(r => r.status === 'PENDING')
    .sort((a, b) => a.entradaPrevista.localeCompare(b.entradaPrevista))
  const active = all.filter(r => r.status === 'ACTIVE')
    .sort((a, b) => a.salidaPrevista.localeCompare(b.salidaPrevista))
  const upcoming = all.filter(r => r.status === 'CONFIRMED')
    .sort((a, b) => a.entradaPrevista.localeCompare(b.entradaPrevista))
  const arrivalsToday = all.filter(r => (r.status === 'CONFIRMED' || r.status === 'ACTIVE') && isToday(r.entradaPrevista)).length
  const ym = new Date().toISOString().slice(0, 7)
  const monthRevenue = all
    .filter(r => r.status === 'COMPLETED' && (r.salidaReal ?? r.salidaPrevista).slice(0, 7) === ym)
    .reduce((sum, r) => sum + r.price, 0)

  const goReservations = (filter: string) => reset('reservations', { filter })

  return (
    <Screen refreshing={false} onRefresh={state.reload}>
      <Text style={h_.date}>{todayLabel()}</Text>
      <Text style={h_.hello}>{greeting()}, {firstName}</Text>

      {parkingFilter && <View style={{ marginTop: 12 }}>{parkingFilter}</View>}

      <View style={h_.grid}>
        <StatTile icon="inbox" label="Para aprobar" value={String(pending.length)} tone={colors.amber} onPress={() => goReservations('pending')} />
        <StatTile icon="activity" label="En curso ahora" value={String(active.length)} tone={colors.emerald} onPress={() => goReservations('active')} />
        <StatTile icon="log-in" label="Entradas hoy" value={String(arrivalsToday)} tone={colors.primary} onPress={() => goReservations('upcoming')} />
        <StatTile icon="trending-up" label="Ingresos del mes" value={money(monthRevenue)} tone={colors.blue} onPress={() => reset('reports')} />
      </View>

      <SectionTitle
        title="Para aprobar"
        action={pending.length > MAX_PENDING ? `Ver todas (${pending.length})` : undefined}
        onAction={() => goReservations('pending')}
      />
      {pending.length === 0 ? (
        <Card style={h_.allClear}>
          <Feather name="check-circle" size={18} color={colors.emerald} />
          <Text style={h_.allClearText}>No hay solicitudes pendientes. Te avisamos cuando llegue una.</Text>
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {pending.slice(0, MAX_PENDING).map(r => (
            <PendingReservationCard
              key={r.id}
              r={r}
              busy={decisions.busyId === r.id}
              onApprove={() => decisions.approve(r.id)}
              onReject={() => decisions.reject(r)}
            />
          ))}
        </View>
      )}

      {upcoming.length > 0 && (
        <>
          <SectionTitle title="Próximas entradas" action="Ver todas" onAction={() => goReservations('upcoming')} />
          <Card style={{ overflow: 'hidden' }}>
            {upcoming.slice(0, MAX_ROWS).map(r => (
              <ReservationLine key={r.id} r={r} right={formatWindow(r.entradaPrevista, r.salidaPrevista).split(' →')[0]} />
            ))}
          </Card>
        </>
      )}

      {active.length > 0 && (
        <>
          <SectionTitle title="En curso" action="Ver todas" onAction={() => goReservations('active')} />
          <Card style={{ overflow: 'hidden' }}>
            {active.slice(0, MAX_ROWS).map(r => (
              <ReservationLine key={r.id} r={r} right={`Sale ${r.salidaPrevista.split(' ')[1] ?? ''}`} />
            ))}
          </Card>
        </>
      )}

      {decisions.modal}
    </Screen>
  )
}

const h_ = themedStyles(() => StyleSheet.create({
  date: { fontSize: 13, color: colors.mutedForeground },
  hello: { fontSize: 24, fontWeight: '800', color: colors.foreground, marginTop: 2, letterSpacing: -0.3 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  tile: {
    flexGrow: 1, flexBasis: '46%', minWidth: 140,
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 14, gap: 6,
  },
  tileIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tileValue: { fontSize: 24, fontWeight: '800', color: colors.foreground, letterSpacing: -0.3 },
  tileLabel: { fontSize: 12, color: colors.mutedForeground },

  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 24, marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.foreground },
  sectionAction: { fontSize: 13, fontWeight: '600', color: colors.primary },

  allClear: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16 },
  allClearText: { flex: 1, fontSize: 13, color: colors.mutedForeground },

  line: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: alpha(colors.border, 70) },
  lineTitle: { fontSize: 14, fontWeight: '600', color: colors.foreground },
  lineSub: { fontSize: 12, color: colors.mutedForeground },
  lineRight: { fontSize: 13, fontWeight: '600', color: colors.foreground },
}))
