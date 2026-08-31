import { useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { Screen, SectionHeader, Tabs, Card, Btn, Input, Toggle, AlertBanner, LoadingBlock, ErrorBlock } from '../components'
import { configurationApi, GeneralConfig, FeatureFlag, Zone, CatalogItem } from '../api/admin.configuration.api'
import { useAsync } from '../hooks/useAsync'
import { colors, alpha } from '../theme'

const zoneStatusColor: Record<string, string> = { ACTIVE: colors.emerald, COMING_SOON: colors.amber, DISABLED: colors.slate }

function ConfigField({ label, value, onChangeText }: { label: string; value: string; onChangeText: (v: string) => void }) {
  return (
    <View style={cf.field}>
      <Text style={cf.fieldLabel}>{label}</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Input value={value} onChangeText={onChangeText} keyboardType="numeric" style={{ width: 100 }} />
        <Btn variant="secondary" size="sm">Guardar</Btn>
      </View>
    </View>
  )
}

function GeneralTab({ data }: { data: GeneralConfig }) {
  const [arrivalWindow, setArrivalWindow] = useState(String(data.arrivalWindowMinutes))
  const [cancelWindow, setCancelWindow] = useState(String(data.cancellationWindowMinutes))
  const [defaultCommission, setDefaultCommission] = useState(String(data.defaultCommission))
  const [reservationToggles, setReservationToggles] = useState(data.reservationToggles)
  const [penaltyToggles, setPenaltyToggles] = useState(data.penaltyToggles)
  const [notificationToggles, setNotificationToggles] = useState(data.notificationToggles)

  return (
    <View style={{ gap: 12 }}>
      <Card style={{ padding: 16 }}>
        <View style={cf.cardHeader}><Feather name="settings" size={14} color={colors.primary} /><Text style={cf.cardTitle}>Reservas</Text></View>
        <ConfigField label="Ventana de llegada default (min)" value={arrivalWindow} onChangeText={setArrivalWindow} />
        <ConfigField label="Ventana de cancelación (min)" value={cancelWindow} onChangeText={setCancelWindow} />
        {reservationToggles.map((t, i) => (
          <Toggle key={t.label} label={t.label} sub={t.sub} value={t.enabled}
            onChange={v => setReservationToggles(reservationToggles.map((x, j) => j === i ? { ...x, enabled: v } : x))} />
        ))}
      </Card>

      <Card style={{ padding: 16 }}>
        <View style={cf.cardHeader}><Feather name="settings" size={14} color={colors.primary} /><Text style={cf.cardTitle}>Penalizaciones & Comisiones</Text></View>
        <ConfigField label="Comisión estándar ($/reserva)" value={defaultCommission} onChangeText={setDefaultCommission} />
        {penaltyToggles.map((t, i) => (
          <Toggle key={t.label} label={t.label} sub={t.sub} value={t.enabled}
            onChange={v => setPenaltyToggles(penaltyToggles.map((x, j) => j === i ? { ...x, enabled: v } : x))} />
        ))}
      </Card>

      <Card style={{ padding: 16 }}>
        <View style={cf.cardHeader}><Feather name="settings" size={14} color={colors.primary} /><Text style={cf.cardTitle}>Notificaciones</Text></View>
        {notificationToggles.map((t, i) => (
          <Toggle key={t.label} label={t.label} value={t.enabled}
            onChange={v => setNotificationToggles(notificationToggles.map((x, j) => j === i ? { ...x, enabled: v } : x))} />
        ))}
      </Card>
    </View>
  )
}

function FeatureFlagsTab({ data }: { data: FeatureFlag[] }) {
  const [flags, setFlags] = useState(data)
  return (
    <View>
      <AlertBanner type="warning" title="Restringido"
        message="Esta sección está restringida a SUPER_ADMIN. Los cambios tienen efecto inmediato en la plataforma." />
      <Card>
        {flags.map((f, i) => (
          <View key={f.key} style={cf.listRow}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={cf.monoLabel}>{f.label}</Text>
              <Text style={cf.metaText}>{f.sub}</Text>
            </View>
            <Toggle label="" value={f.enabled} onChange={v => setFlags(flags.map((fl, j) => j === i ? { ...fl, enabled: v } : fl))} />
          </View>
        ))}
      </Card>
    </View>
  )
}

function ZonesTab({ data }: { data: Zone[] }) {
  return (
    <Card>
      <View style={cf.listHeader}>
        <View style={cf.cardHeaderNoMargin}><Feather name="globe" size={14} color={colors.primary} /><Text style={cf.cardTitle}>Zonas geográficas</Text></View>
        <Btn variant="secondary" size="sm">+ Agregar</Btn>
      </View>
      {data.map(z => (
        <View key={z.id} style={cf.zoneRow}>
          <Feather name="map-pin" size={13} color={colors.mutedForeground} />
          <View style={{ flex: 1 }}>
            <Text style={cf.zoneName}>{z.name}</Text>
            <Text style={cf.metaText}>{z.province}</Text>
          </View>
          <View style={[cf.statusChip, { borderColor: alpha(zoneStatusColor[z.status], 30), backgroundColor: alpha(zoneStatusColor[z.status], 10) }]}>
            <Text style={[cf.statusChipText, { color: zoneStatusColor[z.status] }]}>{z.status}</Text>
          </View>
        </View>
      ))}
    </Card>
  )
}

function CatalogTab({ data, setData, icon, title }: {
  data: CatalogItem[]
  setData: (v: CatalogItem[]) => void
  icon: keyof typeof Feather.glyphMap
  title: string
}) {
  return (
    <Card>
      <View style={cf.listHeader}>
        <View style={cf.cardHeaderNoMargin}><Feather name={icon} size={14} color={colors.primary} /><Text style={cf.cardTitle}>{title}</Text></View>
        <Btn variant="secondary" size="sm">+ Agregar</Btn>
      </View>
      {data.map((it, i) => (
        <View key={it.id} style={cf.catalogRow}>
          <Text style={cf.zoneName}>{it.name}</Text>
          <Toggle label="" value={it.enabled} onChange={v => setData(data.map((x, j) => j === i ? { ...x, enabled: v } : x))} />
        </View>
      ))}
    </Card>
  )
}

export function ConfigurationScreen() {
  const [tab, setTab] = useState('General')

  const generalState = useAsync(() => configurationApi.getGeneral(), [])
  const flagsState = useAsync(() => configurationApi.getFeatureFlags(), [])
  const zonesState = useAsync(() => configurationApi.getZones(), [])
  const servicesState = useAsync(() => configurationApi.getServices(), [])
  const vehiclesState = useAsync(() => configurationApi.getVehicleTypes(), [])

  const [services, setServices] = useState<CatalogItem[]>([])
  const [vehicles, setVehicles] = useState<CatalogItem[]>([])

  if (servicesState.status === 'success' && services.length === 0 && servicesState.data.length > 0) {
    setServices(servicesState.data)
  }
  if (vehiclesState.status === 'success' && vehicles.length === 0 && vehiclesState.data.length > 0) {
    setVehicles(vehiclesState.data)
  }

  const activeTabState = tab === 'General' ? generalState
    : tab === 'Feature Flags' ? flagsState
    : tab === 'Zonas' ? zonesState
    : tab === 'Servicios' ? servicesState
    : vehiclesState

  return (
    <Screen>
      <SectionHeader title="Configuración" subtitle="Ajustes globales de la plataforma" />
      <Tabs tabs={['General', 'Feature Flags', 'Zonas', 'Servicios', 'Vehículos']} active={tab} onChange={setTab} />
      {activeTabState.status === 'loading' && <LoadingBlock />}
      {activeTabState.status === 'error' && <ErrorBlock message={activeTabState.error} onRetry={activeTabState.reload} />}
      {tab === 'General' && generalState.status === 'success' && <GeneralTab data={generalState.data} />}
      {tab === 'Feature Flags' && flagsState.status === 'success' && <FeatureFlagsTab data={flagsState.data} />}
      {tab === 'Zonas' && zonesState.status === 'success' && <ZonesTab data={zonesState.data} />}
      {tab === 'Servicios' && servicesState.status === 'success' && (
        <CatalogTab data={services.length ? services : servicesState.data} setData={setServices} icon="tag" title="Catálogo de servicios" />
      )}
      {tab === 'Vehículos' && vehiclesState.status === 'success' && (
        <CatalogTab data={vehicles.length ? vehicles : vehiclesState.data} setData={setVehicles} icon="truck" title="Tipos de vehículos" />
      )}
    </Screen>
  )
}

const cf = StyleSheet.create({
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  cardHeaderNoMargin: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 13, fontWeight: '600', color: colors.foreground },
  field: { marginBottom: 6 },
  fieldLabel: { fontSize: 11, color: colors.mutedForeground, marginBottom: 6 },
  metaText: { fontSize: 11, color: colors.mutedForeground, marginTop: 2 },
  monoLabel: { fontSize: 13, fontWeight: '600', fontFamily: 'monospace', color: colors.foreground },

  listRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: alpha(colors.border, 60) },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  zoneRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: alpha(colors.border, 60) },
  zoneName: { fontSize: 13, fontWeight: '600', color: colors.foreground },
  statusChip: { borderWidth: 1, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 3 },
  statusChipText: { fontSize: 9, fontFamily: 'monospace' },
  catalogRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: alpha(colors.border, 60) },
})
