import { useEffect, useState } from 'react'
import { View, Text, Pressable, StyleSheet, Modal, Keyboard, useWindowDimensions } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons'
import * as Notifications from 'expo-notifications'

import { NavProvider, useNav, type Screen } from './src/nav'
import { AuthProvider, useAuthOptional } from './src/auth/context'
import { useOwnParkingsShape, type OwnParkingsShape } from './src/hooks/useOwnParkingsShape'
import { useRegisterPushToken } from './src/hooks/useRegisterPushToken'
import { reservationsApi } from './src/api/admin.reservations.api'
import { LoginScreen } from './src/screens/login'
import { ProfileScreen } from './src/screens/profile'
import { colors, alpha, themedStyles, ThemeProvider, useTheme } from './src/theme'
import { EmptyState, ErrorBlock } from './src/components'
import { LugoIntro } from './src/brand/LugoIntro'
import { LugoLogo } from './src/brand/LugoLogo'

import { HomeScreen } from './src/screens/home'
import { DashboardScreen } from './src/screens/dashboard'
import { ParkingsScreen, ParkingDetailScreen } from './src/screens/parkings'
import { UsersScreen, UserDetailScreen } from './src/screens/users'
import { ReservationsScreen, ReservationDetailScreen } from './src/screens/reservations'
import { IncidentsScreen, IncidentDetailScreen } from './src/screens/incidents'
import { PenaltiesScreen, PenaltyDetailScreen } from './src/screens/penalties'
import { SettlementsScreen, SettlementDetailScreen } from './src/screens/settlements'
import { ReportsScreen } from './src/screens/reports'
import { ScanScreen } from './src/screens/scan'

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

// ---------------------------------------------------------------------------
// Navigation model: a bottom tab bar. Each tab is a root screen; details are
// pushed on top of it (nav.tsx), and `root` says which tab is active.
// Incidencias, Penalizaciones, Liquidaciones and the old Métricas screen are
// out of the menu (Métricas lives inside Reportes now); their screens stay
// registered below so nothing that links to them breaks.
// ---------------------------------------------------------------------------
type Tab = {
  root: Screen
  label: string
  icon: keyof typeof Feather.glyphMap
  params?: Record<string, unknown>
  badge?: number
}

/** Owners: 5 tabs. A single-parking owner gets "Mi cochera" straight to its detail. */
function ownerTabs(shape: OwnParkingsShape | null, pending: number): Tab[] {
  const parkingTab: Tab = shape?.kind === 'single'
    ? { root: 'parking-detail', label: 'Mi cochera', icon: 'map-pin', params: { id: shape.parking.id } }
    : { root: 'parkings', label: 'Cocheras', icon: 'map-pin' }
  return [
    { root: 'home', label: 'Inicio', icon: 'home' },
    { root: 'reservations', label: 'Reservas', icon: 'calendar', badge: pending },
    parkingTab,
    { root: 'reports', label: 'Reportes', icon: 'bar-chart-2' },
    { root: 'profile', label: 'Cuenta', icon: 'user' },
  ]
}

/** Parking employees only handle reservations (the backend enforces it too). */
function employeeTabs(pending: number): Tab[] {
  return [
    { root: 'reservations', label: 'Reservas', icon: 'calendar', badge: pending },
    { root: 'profile', label: 'Cuenta', icon: 'user' },
  ]
}

const titleByScreen: Record<Screen, string> = {
  home: 'Inicio', dashboard: 'Métricas', parkings: 'Cocheras', 'parking-detail': 'Cochera',
  users: 'Empleados', 'user-detail': 'Empleado', reservations: 'Reservas',
  'reservation-detail': 'Reserva', scan: 'Escanear QR', incidents: 'Incidencias', 'incident-detail': 'Incidencia',
  penalties: 'Penalizaciones', 'penalty-detail': 'Penalización',
  settlements: 'Liquidaciones', 'settlement-detail': 'Liquidación', reports: 'Reportes',
  profile: 'Cuenta',
}

const screens: Record<Screen, React.FC> = {
  home: HomeScreen,
  dashboard: DashboardScreen,
  parkings: ParkingsScreen, 'parking-detail': ParkingDetailScreen,
  users: UsersScreen, 'user-detail': UserDetailScreen,
  reservations: ReservationsScreen, 'reservation-detail': ReservationDetailScreen,
  scan: ScanScreen,
  incidents: IncidentsScreen, 'incident-detail': IncidentDetailScreen,
  penalties: PenaltiesScreen, 'penalty-detail': PenaltyDetailScreen,
  settlements: SettlementsScreen, 'settlement-detail': SettlementDetailScreen,
  reports: ReportsScreen,
  profile: ProfileScreen,
}

// ---------------------------------------------------------------------------
// Chrome
// ---------------------------------------------------------------------------
function NotificationsPanel({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.notifBackdrop} onPress={onClose}>
        <Pressable style={styles.notifSheet} onPress={e => e.stopPropagation()}>
          <View style={styles.notifHeader}>
            <Text style={styles.notifTitle}>Notificaciones</Text>
            <Pressable onPress={onClose} hitSlop={12} style={styles.iconBtn}><Feather name="x" size={20} color={colors.mutedForeground} /></Pressable>
          </View>
          <EmptyState
            icon="bell-off"
            title="No tenés notificaciones"
            message="Cuando llegue una reserva nueva a tus cocheras, la vas a ver acá."
          />
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function TopBar({ title, showLogo, notifCount, onBell }: {
  title: string; showLogo: boolean; notifCount: number; onBell: () => void
}) {
  const { canBack, back } = useNav()
  const insets = useSafeAreaInsets()
  return (
    <View style={[styles.topbar, { paddingTop: insets.top + 6 }]}>
      {canBack ? (
        <Pressable onPress={back} style={styles.iconBtn} hitSlop={8} accessibilityLabel="Volver">
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>
      ) : null}
      <View style={styles.topbarTitleWrap}>
        {showLogo && !canBack
          ? <LugoLogo height={26} />
          : <Text style={styles.topbarTitle} numberOfLines={1}>{title}</Text>}
      </View>
      <Pressable onPress={onBell} style={styles.iconBtn} hitSlop={8} accessibilityLabel="Notificaciones">
        <Feather name="bell" size={20} color={colors.foreground} />
        {notifCount > 0 && (
          <View style={styles.dotBadge}>
            <Text style={styles.dotBadgeText}>{notifCount > 99 ? '+99' : notifCount}</Text>
          </View>
        )}
      </Pressable>
    </View>
  )
}

function TabBar({ tabs }: { tabs: Tab[] }) {
  const { root, canBack, reset } = useNav()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const compact = width < 360 // small phones: tighter labels so 5 tabs still fit

  return (
    <View style={[styles.tabbar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {tabs.map(t => {
        const active = root === t.root
        const tint = active ? colors.primary : colors.mutedForeground
        return (
          <Pressable
            key={t.root}
            // Tapping the active tab while inside a detail goes back to its root.
            onPress={() => { if (!active || canBack) reset(t.root, t.params) }}
            style={styles.tabItem}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={t.badge ? `${t.label}, ${t.badge} pendientes` : t.label}
          >
            <View style={[styles.tabIconWrap, { backgroundColor: active ? alpha(colors.primary, 16) : 'transparent' }]}>
              <Feather name={t.icon} size={20} color={tint} />
              {t.badge ? (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>{t.badge > 99 ? '99+' : t.badge}</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.tabLabel, compact && { fontSize: 10 }, { color: tint }, active && { fontWeight: '700' }]} numberOfLines={1}>
              {t.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Round button floating right above the middle tab ("Mi cochera"): scans a driver's reservation QR. */
function ScanButton() {
  const { navigate } = useNav()
  // Out of the way while typing: the keyboard pushes it up over the fields.
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setTyping(true))
    const hide = Keyboard.addListener('keyboardDidHide', () => setTyping(false))
    return () => { show.remove(); hide.remove() }
  }, [])
  if (typing) return null
  return (
    <View pointerEvents="box-none" style={styles.scanWrap}>
      <Pressable
        onPress={() => navigate('scan')}
        style={({ pressed }) => [styles.scanBtn, pressed && { opacity: 0.8 }]}
        accessibilityRole="button"
        accessibilityLabel="Escanear QR de una reserva"
      >
        <MaterialCommunityIcons name="qrcode-scan" size={26} color={colors.primaryForeground} />
      </Pressable>
    </View>
  )
}

/** Pending reservations count for the Reservas tab badge. */
function usePendingCount(identityKey: string | null, refreshKey: unknown): number {
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!identityKey) { setCount(0); return }
    let cancelled = false
    reservationsApi.list({ status: 'PENDING' })
      .then(rows => { if (!cancelled) setCount(rows.filter(r => r.status === 'PENDING').length) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [identityKey, refreshKey])
  return count
}

function Shell({ tabs, notifCount, onBell }: { tabs: Tab[]; notifCount: number; onBell: () => void }) {
  const { screen } = useNav()
  const allowed = new Set<Screen>(tabs.map(t => t.root))
  // Employees must never land outside their tabs (plus the reservation detail and the QR scanner).
  const isEmployeeShell = !allowed.has('home')
  const current: Screen = isEmployeeShell && !allowed.has(screen) && screen !== 'reservation-detail' && screen !== 'scan' ? 'reservations' : screen
  const ScreenComponent = screens[current]
  const parkingTab = tabs.find(t => t.root === 'parking-detail')
  const title = current === 'parking-detail' && parkingTab ? 'Mi cochera' : titleByScreen[current]

  return (
    <View style={styles.flex1}>
      {/* Tab roots already have their own big header: the bar shows the logo there
          and the title (with a back arrow) only on pushed detail screens. */}
      <TopBar title={title} showLogo notifCount={notifCount} onBell={onBell} />
      <View style={styles.flex1}>
        <ScreenComponent />
        {current !== 'scan' && <ScanButton />}
      </View>
      <TabBar tabs={tabs} />
    </View>
  )
}

// ---------------------------------------------------------------------------
// Root
// ---------------------------------------------------------------------------
function Root() {
  const { screen, reset } = useNav()
  const { status, principal } = useAuthOptional()
  const { scheme } = useTheme()
  const [introDone, setIntroDone] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifCount, setNotifCount] = useState(0)
  const [notifTick, setNotifTick] = useState(0)
  const insets = useSafeAreaInsets()

  // Identifies *who* is signed in (admin or employee), not just whether someone
  // is: an identity switch (e.g. the dev quick-pick going from María to Diego)
  // resets the stack so the previous identity's screen never leaks into the new one.
  const identityKey = status === 'authenticated' ? (principal?.id ?? null) : null
  const isAdmin = status === 'authenticated' && principal?.kind === 'admin'
  const parkingsShape = useOwnParkingsShape(isAdmin ? identityKey : null)
  // Refreshed on every navigation and on every incoming push.
  const pending = usePendingCount(identityKey, `${screen}:${notifTick}`)
  // Both admins and employees can receive push — not gated to isAdmin.
  useRegisterPushToken(identityKey)
  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener(() => {
      setNotifCount(c => c + 1)
      setNotifTick(t => t + 1)
    })
    return () => sub.remove()
  }, [])

  useEffect(() => {
    if (!identityKey) return
    reset(principal?.kind === 'employee' ? 'reservations' : 'home')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identityKey])

  // Launch intro as a preloader: the real app renders UNDER it from the first
  // frame, so auth, the parkings shape and the first screen's own fetches all
  // run while the animation plays. It lifts once the animation has finished
  // AND the app knows what to show; if loading outlasts the animation, the
  // intro holds its last frame. Once lifted it never comes back.
  const shapeSettled = parkingsShape.status !== 'loading'
  const appReady = status !== 'loading' && (!isAdmin || shapeSettled)
  const [introGone, setIntroGone] = useState(false)
  if (!introGone && introDone && appReady) setIntroGone(true)

  return (
    <View style={styles.flex1}>
      {/* Re-keyed per scheme so a theme change re-renders every screen with the
          new palette, without touching the session or the screen stack above. */}
      <View key={scheme} style={styles.flex1}>{renderContent()}</View>
      {!introGone && <LugoIntro scheme={scheme} onDone={() => setIntroDone(true)} />}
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

    const bell = () => { setNotifOpen(true); setNotifCount(0) }
    const notifications = <NotificationsPanel visible={notifOpen} onClose={() => setNotifOpen(false)} />

    if (principal?.kind === 'employee') {
      return <><Shell tabs={employeeTabs(pending)} notifCount={notifCount} onBell={bell} />{notifications}</>
    }

    // The tab set depends on single-vs-multi parking: wait for it. A failed
    // lookup gets a retry instead of an endless blank screen.
    if (parkingsShape.status === 'error') {
      return (
        <View style={[styles.flex1, { justifyContent: 'center' }]}>
          <ErrorBlock message={parkingsShape.error ?? ''} onRetry={parkingsShape.reload} />
        </View>
      )
    }
    if (parkingsShape.status === 'loading') return <View style={styles.flex1} />

    return <><Shell tabs={ownerTabs(parkingsShape.shape, pending)} notifCount={notifCount} onBell={bell} />{notifications}</>
  }
}

function ThemedApp() {
  const { scheme } = useTheme()
  return (
    <View style={[styles.flex1, { backgroundColor: colors.background }]}>
      <AuthProvider>
        <NavProvider>
          <Root />
        </NavProvider>
      </AuthProvider>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
    </View>
  )
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemedApp />
      </ThemeProvider>
    </SafeAreaProvider>
  )
}

const styles = themedStyles(() => StyleSheet.create({
  flex1: { flex: 1 },

  topbar: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingBottom: 8,
    backgroundColor: colors.background,
  },
  topbarTitleWrap: { flex: 1, paddingHorizontal: 8, minHeight: 40, justifyContent: 'center' },
  topbarTitle: { fontSize: 18, fontWeight: '700', color: colors.foreground },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },

  dotBadge: {
    position: 'absolute', top: 6, right: 4, minWidth: 16, height: 16, paddingHorizontal: 3, borderRadius: 8,
    backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center',
  },
  dotBadgeText: { fontSize: 9, fontWeight: '700', color: '#FFFFFF' },

  tabbar: {
    flexDirection: 'row', paddingTop: 6, paddingHorizontal: 4,
    backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border,
  },
  scanWrap: { position: 'absolute', left: 0, right: 0, bottom: 10, alignItems: 'center' },
  scanBtn: {
    width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.primary, elevation: 6,
    shadowColor: '#000000', shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 3 },
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 2, minHeight: 52, justifyContent: 'center' },
  // overflow 'hidden' is what keeps the rounded pill on Android when the tab changes.
  tabIconWrap: { width: 56, height: 30, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent' },
  tabLabel: { fontSize: 11, fontWeight: '500' },
  tabBadge: {
    position: 'absolute', top: -2, right: 6, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9,
    backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: colors.card,
  },
  tabBadgeText: { fontSize: 10, fontWeight: '800', color: colors.accentForeground },

  notifBackdrop: { flex: 1, backgroundColor: colors.overlay, paddingTop: 80, paddingHorizontal: 16 },
  notifSheet: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 16, overflow: 'hidden' },
  notifHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 4, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.border },
  notifTitle: { fontSize: 15, fontWeight: '700', color: colors.foreground },
}))
