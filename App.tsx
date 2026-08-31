import { useState } from 'react'
import { View, Text, Pressable, StyleSheet, Modal, ScrollView, TextInput } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons'

import { NavProvider, useNav, type Screen } from './src/nav'
import { colors, alpha, MONO } from './src/theme'
import { MonoId } from './src/components'

import { DashboardScreen } from './src/screens/dashboard'
import { ParkingsScreen, ParkingDetailScreen } from './src/screens/parkings'
import { UsersScreen, UserDetailScreen } from './src/screens/users'
import { ReservationsScreen, ReservationDetailScreen } from './src/screens/reservations'
import { IncidentsScreen, IncidentDetailScreen } from './src/screens/incidents'
import { PenaltiesScreen, PenaltyDetailScreen } from './src/screens/penalties'
import { CommissionsScreen } from './src/screens/commissions'
import { SettlementsScreen, SettlementDetailScreen } from './src/screens/settlements'
import { ReportsScreen } from './src/screens/reports'
import { AuditScreen } from './src/screens/audit'
import { ConfigurationScreen } from './src/screens/configuration'

type NavGroup = { id: Screen; label: string; icon: keyof typeof Feather.glyphMap; badge?: number; detail?: Screen }

const navItems: NavGroup[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid' },
  { id: 'parkings', label: 'Estacionamientos', icon: 'square', badge: 2, detail: 'parking-detail' },
  { id: 'users', label: 'Usuarios', icon: 'users', detail: 'user-detail' },
  { id: 'reservations', label: 'Reservas', icon: 'calendar', detail: 'reservation-detail' },
  { id: 'incidents', label: 'Incidencias', icon: 'alert-circle', badge: 2, detail: 'incident-detail' },
  { id: 'penalties', label: 'Penalizaciones', icon: 'alert-triangle', detail: 'penalty-detail' },
  { id: 'commissions', label: 'Comisiones', icon: 'dollar-sign' },
  { id: 'settlements', label: 'Liquidaciones', icon: 'file-text', badge: 2, detail: 'settlement-detail' },
  { id: 'reports', label: 'Reportes', icon: 'bar-chart-2' },
  { id: 'audit', label: 'Auditoría', icon: 'shield' },
  { id: 'configuration', label: 'Configuración', icon: 'settings' },
]

const titleByScreen: Record<Screen, string> = {
  dashboard: 'Dashboard', parkings: 'Estacionamientos', 'parking-detail': 'Parking',
  users: 'Usuarios', 'user-detail': 'Usuario', reservations: 'Reservas',
  'reservation-detail': 'Reserva', incidents: 'Incidencias', 'incident-detail': 'Incidencia',
  penalties: 'Penalizaciones', 'penalty-detail': 'Penalización', commissions: 'Comisiones',
  settlements: 'Liquidaciones', 'settlement-detail': 'Liquidación', reports: 'Reportes',
  audit: 'Auditoría', configuration: 'Configuración',
}

const searchSuggestions = [
  { type: 'RESERVAS', items: [{ id: '#82731', sub: 'Parking Centro · Facundo Díaz' }, { id: '#82735', sub: 'Parking Centro · No honrada' }] },
  { type: 'USUARIOS', items: [{ id: 'Facundo Díaz', sub: 'facundo.diaz@gmail.com' }, { id: 'Ana Lucía Méndez', sub: 'almendes@gmail.com' }] },
  { type: 'PARKINGS', items: [{ id: 'Parking Centro', sub: 'CABA · Activo' }, { id: 'Parking Palermo', sub: 'CABA · Activo' }] },
]

function GlobalSearch({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [q, setQ] = useState('')
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.searchBackdrop} onPress={onClose}>
        <Pressable style={styles.searchSheet} onPress={e => e.stopPropagation()}>
          <View style={styles.searchInputRow}>
            <Feather name="search" size={16} color={colors.mutedForeground} />
            <TextInput
              value={q} onChangeText={setQ} autoFocus placeholderTextColor={colors.mutedForeground}
              placeholder="Buscar reserva, usuario, patente, parking..." style={styles.searchInput}
            />
            <Pressable onPress={onClose}><Feather name="x" size={16} color={colors.mutedForeground} /></Pressable>
          </View>
          <ScrollView style={{ maxHeight: 400 }}>
            {q.length === 0 ? (
              <Text style={styles.searchHint}>Busca por ID de reserva, nombre de usuario, patente, email o nombre de parking</Text>
            ) : (
              searchSuggestions.map(group => {
                const matches = group.items.filter(i => i.id.toLowerCase().includes(q.toLowerCase()) || i.sub.toLowerCase().includes(q.toLowerCase()))
                if (matches.length === 0) return null
                return (
                  <View key={group.type} style={{ marginBottom: 8 }}>
                    <Text style={styles.searchGroupLabel}>{group.type}</Text>
                    {matches.map(item => (
                      <Pressable key={item.id} onPress={onClose} style={styles.searchResultRow}>
                        <View style={styles.searchResultIcon}><Feather name="search" size={12} color={colors.primary} /></View>
                        <View>
                          <Text style={styles.searchResultTitle}>{item.id}</Text>
                          <Text style={styles.searchResultSub}>{item.sub}</Text>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                )
              })
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function Drawer({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { screen, navigate } = useNav()
  const insets = useSafeAreaInsets()

  const activeGroup = navItems.find(n => n.id === screen || n.detail === screen)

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
            {navItems.map(item => {
              const active = activeGroup?.id === item.id
              return (
                <Pressable
                  key={item.id}
                  onPress={() => { navigate(item.id); onClose() }}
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
            <View style={styles.drawerAvatar}><Text style={styles.drawerAvatarText}>MA</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.drawerUserName}>María Admin</Text>
              <Text style={styles.drawerUserRole}>SUPER_ADMIN</Text>
            </View>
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
  commissions: CommissionsScreen,
  settlements: SettlementsScreen, 'settlement-detail': SettlementDetailScreen,
  reports: ReportsScreen,
  audit: AuditScreen,
  configuration: ConfigurationScreen,
}

function Root() {
  const { screen, canBack, back } = useNav()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const insets = useSafeAreaInsets()

  const ScreenComponent = screens[screen]

  return (
    <View style={styles.flex1}>
      <View style={[styles.topbar, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={canBack ? back : () => setDrawerOpen(true)} style={styles.topbarBtn}>
          <Feather name={canBack ? 'arrow-left' : 'menu'} size={19} color={colors.foreground} />
        </Pressable>
        <Text style={styles.topbarTitle} numberOfLines={1}>{titleByScreen[screen]}</Text>
        <Pressable onPress={() => setSearchOpen(true)} style={styles.topbarBtn}>
          <Feather name="search" size={18} color={colors.foreground} />
        </Pressable>
        <Pressable style={styles.topbarBtn}>
          <Feather name="bell" size={18} color={colors.foreground} />
          <View style={styles.notifDot} />
        </Pressable>
      </View>

      <View style={styles.flex1}>
        <ScreenComponent />
      </View>

      <Drawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <GlobalSearch visible={searchOpen} onClose={() => setSearchOpen(false)} />
    </View>
  )
}

export default function App() {
  return (
    <SafeAreaProvider>
      <View style={[styles.flex1, { backgroundColor: colors.background }]}>
        <NavProvider>
          <Root />
        </NavProvider>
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
  notifDot: { position: 'absolute', top: 6, right: 6, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.red },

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

  searchBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', paddingTop: 80, paddingHorizontal: 16 },
  searchSheet: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: 'hidden', maxHeight: '75%' },
  searchInputRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  searchInput: { flex: 1, fontSize: 14, color: colors.foreground, padding: 0 },
  searchHint: { fontSize: 13, color: colors.mutedForeground, textAlign: 'center', paddingVertical: 24, paddingHorizontal: 16 },
  searchGroupLabel: { fontSize: 10, fontWeight: '700', color: colors.mutedForeground, letterSpacing: 1, textTransform: 'uppercase', paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4 },
  searchResultRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8 },
  searchResultIcon: { width: 22, height: 22, borderRadius: 6, backgroundColor: alpha(colors.primary, 15), alignItems: 'center', justifyContent: 'center' },
  searchResultTitle: { fontSize: 13, fontWeight: '600', color: colors.foreground },
  searchResultSub: { fontSize: 11, color: colors.mutedForeground },
})
