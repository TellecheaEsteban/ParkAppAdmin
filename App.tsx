import { useEffect, useState } from 'react'
import { View, Text, Pressable, StyleSheet, Modal, ScrollView, useColorScheme } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons'
import * as Notifications from 'expo-notifications'

import { NavProvider, useNav, type Screen } from './src/nav'
import { AuthProvider, useAuthOptional } from './src/auth/context'
import { initialsOf } from './src/auth/principal'
import { useOwnParkingsShape, type OwnParkingsShape } from './src/hooks/useOwnParkingsShape'
import { useRegisterPushToken } from './src/hooks/useRegisterPushToken'
import { LoginScreen } from './src/screens/login'
import { ProfileScreen } from './src/screens/profile'
import { colors, alpha, MONO } from './src/theme'
import { MonoId, EmptyState, ErrorBlock } from './src/components'
import { LugoIntro } from './src/brand/LugoIntro'

import { DashboardScreen } from './src/screens/dashboard'
import { ParkingsScreen, ParkingDetailScreen } from './src/screens/parkings'
import { UsersScreen, UserDetailScreen } from './src/screens/users'
import { ReservationsScreen, ReservationDetailScreen } from './src/screens/reservations'
import { IncidentsScreen, IncidentDetailScreen } from './src/screens/incidents'
import { PenaltiesScreen, PenaltyDetailScreen } from './src/screens/penalties'
import { SettlementsScreen, SettlementDetailScreen } from './src/screens/settlements'
import { ReportsScreen } from './src/screens/reports'

// Shows a push while the app is foregrounded too (default RN/iOS behavior is
// to swallow it silently otherwise).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

type NavGroup = {
  id: Screen; label: string; icon: keyof typeof Feather.glyphMap; badge?: number
  detail?: Screen
  /** Extra params to navigate with — e.g. the one parking's id when this
   *  item points straight at `parking-detail`. */
  params?: Record<string, unknown>
}

const navItems: NavGroup[] = [
  { id: 'dashboard', label: 'Métricas', icon: 'grid' },
  { id: 'parkings', label: 'Estacionamientos', icon: 'square', badge: 2, detail: 'parking-detail' },
  { id: 'users', label: 'Empleados', icon: 'users', detail: 'user-detail' },
  { id: 'reservations', label: 'Reservas', icon: 'calendar', detail: 'reservation-detail' },
  { id: 'incidents', label: 'Incidencias', icon: 'alert-circle', badge: 2, detail: 'incident-detail' },
  { id: 'penalties', label: 'Penalizaciones', icon: 'alert-triangle', detail: 'penalty-detail' },
  { id: 'settlements', label: 'Liquidaciones', icon: 'file-text', badge: 2, detail: 'settlement-detail' },
  { id: 'reports', label: 'Reportes', icon: 'bar-chart-2' },
]

/**
 * For a single-parking owner, Dashboard/Estacionamientos/Reservas collapse
 * into one item pointing straight at that parking's own detail — there's
 * nothing to list or aggregate when there's only one. Everyone else
 * (0 or 2+ parkings) keeps the full `navItems` above unchanged.
 */
function navItemsFor(shape: OwnParkingsShape | null): NavGroup[] {
  if (shape?.kind !== 'single') return navItems
  return [
    { id: 'parking-detail', label: 'Mi Estacionamiento', icon: 'square', params: { id: shape.parking.id } },
    { id: 'users', label: 'Empleados', icon: 'users', detail: 'user-detail' },
    { id: 'incidents', label: 'Incidencias', icon: 'alert-circle', badge: 2, detail: 'incident-detail' },
    { id: 'penalties', label: 'Penalizaciones', icon: 'alert-triangle', detail: 'penalty-detail' },
    { id: 'settlements', label: 'Liquidaciones', icon: 'file-text', badge: 2, detail: 'settlement-detail' },
    { id: 'reports', label: 'Reportes', icon: 'bar-chart-2' },
  ]
}

const titleByScreen: Record<Screen, string> = {
  dashboard: 'Métricas', parkings: 'Estacionamientos', 'parking-detail': 'Parking',
  users: 'Empleados', 'user-detail': 'Empleado', reservations: 'Reservas',
  'reservation-detail': 'Reserva', incidents: 'Incidencias', 'incident-detail': 'Incidencia',
  penalties: 'Penalizaciones', 'penalty-detail': 'Penalización',
  settlements: 'Liquidaciones', 'settlement-detail': 'Liquidación', reports: 'Reportes',
  profile: 'Mi perfil',
}

function NotificationsPanel({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.notifBackdrop} onPress={onClose}>
        <Pressable style={styles.notifSheet} onPress={e => e.stopPropagation()}>
          <View style={styles.notifHeader}>
            <Text style={styles.notifTitle}>Notificaciones</Text>
            <Pressable onPress={onClose} hitSlop={12} style={styles.notifClose}><Feather name="x" size={20} color={colors.mutedForeground} /></Pressable>
          </View>
          <EmptyState
            icon="bell-off"
            title="No tenés notificaciones"
            message="Cuando llegue una reserva nueva a tus estacionamientos, la vas a ver acá."
          />
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function Drawer({ visible, onClose, items }: { visible: boolean; onClose: () => void; items: NavGroup[] }) {
  const { screen, navigate } = useNav()
  const { principal, signOut } = useAuthOptional()
  const insets = useSafeAreaInsets()

  const activeGroup = items.find(n => n.id === screen || n.detail === screen)

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.drawerBackdrop} onPress={onClose}>
        <Pressable style={[styles.drawerPanel, { paddingTop: insets.top }]} onPress={e => e.stopPropagation()}>
          <View style={styles.drawerLogo}>
            <View style={styles.drawerLogoIcon}>
              <MaterialCommunityIcons name="parking" size={16} color="#fff" />
            </View>
            <View>
              <Text style={styles.drawerLogoTitle}>Platform</Text>
              <Text style={styles.drawerLogoSub}>ADMIN</Text>
            </View>
            <Pressable onPress={onClose} style={{ marginLeft: 'auto', padding: 4 }}>
              <Feather name="x" size={18} color={colors.mutedForeground} />
            </Pressable>
          </View>

          <ScrollView style={{ flex: 1 }}>
            {items.map(item => {
              const active = activeGroup?.id === item.id
              return (
                <Pressable
                  key={item.id}
                  onPress={() => { navigate(item.id, item.params); onClose() }}
                  style={[styles.drawerItem, active && styles.drawerItemActive]}
                >
                  <Feather name={item.icon} size={16} color={active ? colors.primary : colors.mutedForeground} />
                  <Text style={[styles.drawerItemLabel, active && { color: colors.primary }]}>{item.label}</Text>
                  {item.badge ? (
                    <View style={styles.drawerBadge}><Text style={styles.drawerBadgeText}>{item.badge}</Text></View>
                  ) : null}
                </Pressable>
              )
            })}
          </ScrollView>

          <View style={[styles.drawerUser, { paddingBottom: insets.bottom + 12 }]}>
            <View style={styles.drawerAvatar}>
              <Text style={styles.drawerAvatarText}>{principal ? initialsOf(principal.name) : '—'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.drawerUserName}>{principal?.name ?? 'Sin sesión'}</Text>
              <Text style={styles.drawerUserRole}>
                {principal ? 'Admin · solo sus parkings' : ''}
              </Text>
            </View>
            {principal ? (
              <Pressable onPress={() => { signOut(); onClose() }} style={{ padding: 6 }}>
                <Feather name="log-out" size={16} color={colors.mutedForeground} />
              </Pressable>
            ) : null}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const screens: Record<Screen, React.FC> = {
  dashboard: DashboardScreen,
  parkings: ParkingsScreen, 'parking-detail': ParkingDetailScreen,
  users: UsersScreen, 'user-detail': UserDetailScreen,
  reservations: ReservationsScreen, 'reservation-detail': ReservationDetailScreen,
  incidents: IncidentsScreen, 'incident-detail': IncidentDetailScreen,
  penalties: PenaltiesScreen, 'penalty-detail': PenaltyDetailScreen,
  settlements: SettlementsScreen, 'settlement-detail': SettlementDetailScreen,
  reports: ReportsScreen,
  profile: ProfileScreen,
}

// Parking employees get a stripped shell: only Reservas (+ its detail), no
// drawer, no search. Everything else is admin-only (backend enforces it too).
function EmployeeShell() {
  const { screen, canBack, back } = useNav()
  const { principal, signOut } = useAuthOptional()
  const insets = useSafeAreaInsets()
  const current = screen === 'reservation-detail' ? 'reservation-detail' : 'reservations'
  const ScreenComponent = screens[current]

  return (
    <View style={styles.flex1}>
      <View style={[styles.topbar, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={canBack ? back : undefined} style={styles.topbarBtn}>
          <Feather name={canBack ? 'arrow-left' : 'calendar'} size={19} color={colors.foreground} />
        </Pressable>
        <Text style={styles.topbarTitle} numberOfLines={1}>
          {current === 'reservation-detail' ? 'Reserva' : 'Reservas'}
        </Text>
        <Text style={styles.employeeName} numberOfLines={1}>{principal?.name}</Text>
        <Pressable onPress={() => signOut()} style={styles.topbarBtn}>
          <Feather name="log-out" size={18} color={colors.foreground} />
        </Pressable>
      </View>
      <View style={styles.flex1}><ScreenComponent /></View>
    </View>
  )
}

function Root() {
  const { screen, canBack, back, navigate, reset } = useNav()
  const { status, principal } = useAuthOptional()
  // Lugo intro on app launch only (not on later sign-ins). The admin UI itself is
  // dark-only, so the intro is dark unless the phone is explicitly in light mode.
  const systemScheme = useColorScheme()
  const introScheme = systemScheme === 'light' ? 'light' : 'dark'
  const [introDone, setIntroDone] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifCount, setNotifCount] = useState(0)
  const insets = useSafeAreaInsets()

  // Identifies *who* is signed in (admin or employee) — not just whether
  // someone is. Used below to detect an identity switch (e.g. the dev
  // quick-pick going from María to Diego) so stale screen/params and a
  // stale parkings list from the PREVIOUS identity never leak into the new
  // one (that previously caused e.g. Diego rendering María's parking detail
  // and getting a 404 from the backend's ownership check).
  const identityKey = status === 'authenticated' ? (principal?.id ?? null) : null
  const isAdmin = status === 'authenticated' && principal?.kind === 'admin'
  const parkingsShape = useOwnParkingsShape(isAdmin ? identityKey : null)
  // Both admins and employees can receive push — not gated to isAdmin.
  useRegisterPushToken(identityKey)
  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener(() => setNotifCount(c => c + 1))
    return () => sub.remove()
  }, [])

  // Whether the one-time "land on the right home screen" redirect has fired
  // yet for the CURRENT identity. Tracked separately from `screen` itself,
  // since a single-parking owner navigating away from their parking
  // afterwards (e.g. to Empleados) is expected and must NOT re-trigger the
  // "still redirecting" loading state below.
  //
  // Real state, not a ref: the loading gate below reads this value to decide
  // whether to keep showing the blank gate. A ref mutated from inside the
  // effect wouldn't re-render Root when it flips to `true` — for a 'single'
  // shape that went unnoticed because the same effect also calls `reset()`,
  // whose own state update incidentally forced the re-render that picked up
  // the ref change; for 'empty' or 'multi' shapes (no `reset()` call) the
  // gate never got re-evaluated and the app was stuck on the blank gate
  // forever even after the shape had resolved.
  const [hasAppliedInitialShape, setHasAppliedInitialShape] = useState(false)
  const [lastIdentityKey, setLastIdentityKey] = useState<string | null>(null)

  // Detected synchronously during render (not only in the effect below) so
  // the very first render after an identity switch never shows the
  // PREVIOUS identity's screen — there's no gap where stale content could
  // flash or fire a request under the new identity.
  if (identityKey !== lastIdentityKey) {
    setLastIdentityKey(identityKey)
    setHasAppliedInitialShape(false)
  }

  // Clears whatever screen/params the previous identity was viewing on an
  // identity switch (harmless no-op on first load, since the stack already
  // defaults to `parkings`). The effect below then lands the new identity
  // on its actual home once its shape is known.
  useEffect(() => {
    reset('parkings')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identityKey])

  useEffect(() => {
    if (!parkingsShape.shape || hasAppliedInitialShape) return
    setHasAppliedInitialShape(true)
    if (parkingsShape.shape.kind === 'single') {
      reset('parking-detail', { id: parkingsShape.shape.parking.id })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parkingsShape.shape, hasAppliedInitialShape])

  // Launch intro as a preloader: the real app renders UNDER it from the first
  // frame, so auth, the parkings shape and the first screen's own fetches all
  // run while the animation plays. It lifts once the animation has finished
  // AND the app knows what to show; if loading outlasts the animation, the
  // intro holds its last frame. Once lifted it never comes back (later
  // sign-ins don't replay it).
  const shapeSettled = parkingsShape.status === 'error' || hasAppliedInitialShape
  const appReady = status !== 'loading' && (!isAdmin || shapeSettled)
  const [introGone, setIntroGone] = useState(false)
  if (!introGone && introDone && appReady) setIntroGone(true)

  return (
    <View style={styles.flex1}>
      {renderContent()}
      {!introGone && <LugoIntro scheme={introScheme} onDone={() => setIntroDone(true)} />}
    </View>
  )

  function renderContent() {
    if (status === 'loading') return null
    if (status === 'unauthenticated') {
      return (
        <View style={[styles.flex1, { paddingTop: insets.top + 8 }]}>
          <LoginScreen />
        </View>
      )
    }

    if (principal?.kind === 'employee') return <EmployeeShell />

    // Still resolving single-vs-multi, or resolved-but-not-yet-redirected —
    // brief blank frame so a single-parking owner never sees a flash of the
    // stack's default `dashboard` start screen before landing on their parking.
    // A failed lookup gets a retry instead of an endless blank screen.
    if (parkingsShape.status === 'error') {
      return (
        <View style={[styles.flex1, { justifyContent: 'center' }]}>
          <ErrorBlock message={parkingsShape.error ?? ''} onRetry={parkingsShape.reload} />
        </View>
      )
    }
    if (parkingsShape.status === 'loading' || !hasAppliedInitialShape) {
      return <View style={styles.flex1} />
    }

    const ScreenComponent = screens[screen]
    const items = navItemsFor(parkingsShape.shape)
    const singleParking = parkingsShape.shape?.kind === 'single' ? parkingsShape.shape.parking : null
    const title = singleParking && screen === 'parking-detail' ? singleParking.name : titleByScreen[screen]

    return (
      <View style={styles.flex1}>
        <View style={[styles.topbar, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={canBack ? back : () => setDrawerOpen(true)} style={styles.topbarBtn}>
            <Feather name={canBack ? 'arrow-left' : 'menu'} size={19} color={colors.foreground} />
          </Pressable>
          <Text style={styles.topbarTitle} numberOfLines={1}>{title}</Text>
          <Pressable onPress={() => { setNotifOpen(true); setNotifCount(0) }} style={styles.topbarBtn}>
            <Feather name="bell" size={18} color={colors.foreground} />
            {notifCount > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>{notifCount > 99 ? "+99" : notifCount}</Text>
              </View>
            )}
          </Pressable>
          <Pressable onPress={() => navigate('profile')} style={styles.topbarBtn}>
            <Feather name="user" size={18} color={screen === 'profile' ? colors.primary : colors.foreground} />
          </Pressable>
        </View>

        <View style={styles.flex1}>
          <ScreenComponent />
        </View>

        <Drawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} items={items} />
        <NotificationsPanel visible={notifOpen} onClose={() => setNotifOpen(false)} />
      </View>
    )
  }
}

export default function App() {
  return (
    <SafeAreaProvider>
      <View style={[styles.flex1, { backgroundColor: colors.background }]}>
        <AuthProvider>
          <NavProvider>
            <Root />
          </NavProvider>
        </AuthProvider>
        <StatusBar style="light" />
      </View>
    </SafeAreaProvider>
  )
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },

  topbar: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingBottom: 10,
    backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  topbarBtn: { padding: 8, borderRadius: 8 },
  topbarTitle: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.foreground, marginLeft: 2 },
  employeeName: { fontSize: 12, color: colors.mutedForeground, maxWidth: 120 },

  notifBadge: { position: 'absolute', top: 2, right: 0, minWidth: 16, height: 16, paddingHorizontal: 3, borderRadius: 8, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' },
  notifBadgeText: { fontSize: 9, fontWeight: '700', color: '#fff' },
  notifBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', paddingTop: 80, paddingHorizontal: 16 },
  notifSheet: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: 'hidden' },
  notifHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  notifClose: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', margin: -8 },
  notifTitle: { fontSize: 14, fontWeight: '600', color: colors.foreground },

  drawerBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', flexDirection: 'row' },
  drawerPanel: { width: 260, maxWidth: '82%', height: '100%', backgroundColor: colors.sidebarBg, borderRightWidth: 1, borderRightColor: colors.sidebarBorder },
  drawerLogo: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.sidebarBorder },
  drawerLogoIcon: { width: 28, height: 28, borderRadius: 8, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  drawerLogoTitle: { fontSize: 13, fontWeight: '700', color: colors.foreground },
  drawerLogoSub: { fontSize: 10, color: colors.mutedForeground, fontFamily: MONO },

  drawerItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, marginHorizontal: 6, marginVertical: 1, borderRadius: 8 },
  drawerItemActive: { backgroundColor: alpha(colors.primary, 15) },
  drawerItemLabel: { flex: 1, fontSize: 14, color: colors.mutedForeground },
  drawerBadge: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  drawerBadgeText: { fontSize: 10, fontWeight: '700', color: '#fff' },

  drawerUser: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.sidebarBorder },
  drawerAvatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: alpha(colors.primary, 20), alignItems: 'center', justifyContent: 'center' },
  drawerAvatarText: { fontSize: 12, fontWeight: '700', color: colors.primary },
  drawerUserName: { fontSize: 12, fontWeight: '600', color: colors.foreground },
  drawerUserRole: { fontSize: 10, color: colors.amber, fontFamily: MONO },

})
