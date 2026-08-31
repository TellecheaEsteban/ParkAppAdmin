import { useState } from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { Feather } from "@expo/vector-icons";
import {
  Screen,
  SectionHeader,
  Card,
  Badge,
  Btn,
  Input,
  Select,
  Tabs,
  MonoId,
  ListRow,
  DetailField,
  ActionModal,
  ProgressBar,
  EmptyState,
  LoadingBlock,
  ErrorBlock,
} from "../components";
import { parkingsApi, AdminParking } from "../api/admin.parkings.api";
import { useAsync } from "../hooks/useAsync";
import { useNav } from "../nav";
import { colors, alpha } from "../theme";

const statusOptions = [
  { value: "", label: "Todos los estados" },
  { value: "ACTIVE", label: "Activos" },
  { value: "PENDING_APPROVAL", label: "Pendiente aprobación" },
  { value: "SUSPENDED", label: "Suspendidos" },
];

const suspendReasons = [
  { value: "", label: "Seleccionar motivo" },
  { value: "Incumplimiento", label: "Incumplimiento" },
  { value: "Información incorrecta", label: "Información incorrecta" },
  { value: "Fraude", label: "Fraude" },
  { value: "Problemas operativos", label: "Problemas operativos" },
  { value: "Solicitud del parking", label: "Solicitud del parking" },
  { value: "Otro", label: "Otro" },
];

export function ParkingsScreen() {
  const { navigate } = useNav();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showNew, setShowNew] = useState(false);

  const state = useAsync(() => parkingsApi.list(), []);

  if (state.status === "loading") return <Screen><SectionHeader title="Estacionamientos" /><LoadingBlock /></Screen>;
  if (state.status === "error") return <Screen><SectionHeader title="Estacionamientos" /><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>;

  const parkings: AdminParking[] = state.data;
  const filtered = parkings.filter(
    (p) =>
      (p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.city.toLowerCase().includes(search.toLowerCase())) &&
      (!statusFilter || p.status === statusFilter),
  );

  const counts = {
    active: parkings.filter((p) => p.status === "ACTIVE").length,
    pending: parkings.filter((p) => p.status === "PENDING_APPROVAL").length,
    suspended: parkings.filter((p) => p.status === "SUSPENDED").length,
  };

  return (
    <Screen>
      <SectionHeader
        title="Estacionamientos"
        subtitle={
          parkings.length === 0
            ? "No hay estacionamientos registrados, agrega uno !"
            : `${parkings.length} registrados en la plataforma`
        }
        actions={
          <Btn variant="primary" size="sm" onPress={() => setShowNew(true)}>
            + Nuevo
          </Btn>
        }
      />
      <View style={p_.statGrid}>
        <View style={[p_.statBox, { backgroundColor: alpha(colors.emerald, 6), borderColor: alpha(colors.emerald, 20) }]}>
          <Text style={[p_.statCount, { color: colors.emerald }]}>{counts.active}</Text>
          <Text style={p_.statLabel}>Activos</Text>
        </View>
        <View style={[p_.statBox, { backgroundColor: alpha(colors.amber, 6), borderColor: alpha(colors.amber, 20) }]}>
          <Text style={[p_.statCount, { color: colors.amber }]}>{counts.pending}</Text>
          <Text style={p_.statLabel}>Pend. aprobación</Text>
        </View>
        <View style={[p_.statBox, { backgroundColor: alpha(colors.red, 6), borderColor: alpha(colors.red, 20) }]}>
          <Text style={[p_.statCount, { color: colors.red }]}>{counts.suspended}</Text>
          <Text style={p_.statLabel}>Suspendidos</Text>
        </View>
        <View style={[p_.statBox, { backgroundColor: alpha(colors.blue, 6), borderColor: alpha(colors.blue, 20) }]}>
          <Text style={[p_.statCount, { color: colors.blue }]}>{parkings.length}</Text>
          <Text style={p_.statLabel}>Total</Text>
        </View>
      </View>

      <Card>
        <View style={p_.filters}>
          <Input placeholder="Buscar por nombre o ciudad..." value={search} onChangeText={setSearch} style={{ flex: 1 }} />
          <Select value={statusFilter} onChange={setStatusFilter} options={statusOptions} />
        </View>
        {filtered.length === 0 ? (
          <EmptyState icon="search" title="Sin resultados" message="No hay estacionamientos para estos filtros." />
        ) : (
          filtered.map((pk) => (
            <ListRow
              key={pk.id}
              onPress={() => navigate("parking-detail", { id: pk.id })}
              title={
                <View style={p_.rowTitleWrap}>
                  <Text style={p_.rowTitle}>{pk.name}</Text>
                  <Badge status={pk.status} />
                </View>
              }
              subtitle={`${pk.city} · ${pk.reservasMonth} reservas/mes · comisión $${pk.commission}`}
              trailing={
                pk.score != null ? (
                  <Text style={[p_.scoreText, { color: pk.score >= 80 ? colors.emerald : pk.score >= 60 ? colors.amber : colors.red }]}>
                    {pk.score}
                  </Text>
                ) : undefined
              }
            />
          ))
        )}
      </Card>

      {counts.pending > 0 && (
        <View style={p_.pendingBanner}>
          <Feather name="clock" size={14} color={colors.amber} />
          <Text style={p_.pendingText}>
            {counts.pending} estacionamiento{counts.pending > 1 ? "s" : ""} pendiente{counts.pending > 1 ? "s" : ""} de aprobación
          </Text>
        </View>
      )}

      <NewParkingModal
        visible={showNew}
        onClose={() => setShowNew(false)}
        onCreated={() => { setShowNew(false); state.reload() }}
      />
    </Screen>
  );
}

const emptyForm = { name: "", city: "", address: "", capacity: "", marketplaceCapacity: "", commission: "500" };

function NewParkingModal({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState(emptyForm);
  const set = (key: keyof typeof emptyForm) => (value: string) => setForm((prev) => ({ ...prev, [key]: value }));
  const valid = form.name.trim() !== "" && form.city.trim() !== "" && form.address.trim() !== "" && Number(form.capacity) > 0;

  const submit = async () => {
    if (!valid) return;
    await parkingsApi.create({
      name: form.name.trim(),
      city: form.city.trim(),
      address: form.address.trim(),
      capacity: Number(form.capacity),
      marketplaceCapacity: Number(form.marketplaceCapacity) || Number(form.capacity),
      commission: Number(form.commission) || 500,
    });
    setForm(emptyForm);
    onCreated();
  };

  const close = () => { setForm(emptyForm); onClose(); };

  return (
    <ActionModal visible={visible} onClose={close}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 }}>
        <View style={[p_.modalIcon, { backgroundColor: alpha(colors.primary, 15) }]}>
          <Feather name="plus" size={16} color={colors.primary} />
        </View>
        <View>
          <Text style={p_.modalTitle}>Nuevo estacionamiento</Text>
          <Text style={p_.metaText}>Se creará como pendiente de aprobación</Text>
        </View>
      </View>

      <ScrollView style={{ maxHeight: 380 }} keyboardShouldPersistTaps="handled">
        <Text style={p_.fieldLabelBlock}>Nombre comercial *</Text>
        <Input placeholder="Parking Centro" value={form.name} onChangeText={set("name")} />
        <Text style={[p_.fieldLabelBlock, { marginTop: 12 }]}>Ciudad *</Text>
        <Input placeholder="CABA" value={form.city} onChangeText={set("city")} />
        <Text style={[p_.fieldLabelBlock, { marginTop: 12 }]}>Dirección *</Text>
        <Input placeholder="Av. Corrientes 1234" value={form.address} onChangeText={set("address")} />
        <Text style={[p_.fieldLabelBlock, { marginTop: 12 }]}>Capacidad física *</Text>
        <Input placeholder="120" keyboardType="numeric" value={form.capacity} onChangeText={set("capacity")} />
        <Text style={[p_.fieldLabelBlock, { marginTop: 12 }]}>Capacidad marketplace</Text>
        <Input placeholder="Igual a la capacidad física" keyboardType="numeric" value={form.marketplaceCapacity} onChangeText={set("marketplaceCapacity")} />
        <Text style={[p_.fieldLabelBlock, { marginTop: 12 }]}>Comisión por reserva</Text>
        <Input placeholder="500" keyboardType="numeric" value={form.commission} onChangeText={set("commission")} />
      </ScrollView>

      <View style={p_.modalActions}>
        <Btn variant="secondary" onPress={close}>Cancelar</Btn>
        <Btn variant="primary" disabled={!valid} onPress={submit}>Crear estacionamiento</Btn>
      </View>
    </ActionModal>
  );
}

export function ParkingDetailScreen() {
  const { params } = useNav();
  const [tab, setTab] = useState("Resumen");
  const [showSuspend, setShowSuspend] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");

  const state = useAsync(() => parkingsApi.getById(params.id), [params.id]);

  if (state.status === "loading") return <Screen><LoadingBlock /></Screen>;
  if (state.status === "error") return <Screen><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>;

  const parking = state.data;
  const commissionHistory = parking.commissionHistory ?? [];

  const scoreFactors = [
    ["Reservas honradas", parking.score! >= 80 ? 98 : 72],
    ["Cancelaciones", parking.score! >= 80 ? 94 : 68],
    ["Disputas", parking.score! >= 80 ? 97 : 61],
    ["Disponibilidad", parking.score! >= 80 ? 99 : 85],
  ] as const;

  return (
    <Screen>
      <View style={p_.header}>
        <View style={{ flex: 1 }}>
          <View style={p_.rowTitleWrap}>
            <Text style={p_.detailTitle}>{parking.name}</Text>
            <Badge status={parking.status} />
          </View>
          <View style={p_.metaRow}>
            <Feather name="map-pin" size={12} color={colors.mutedForeground} />
            <Text style={p_.metaText}>{parking.address}, {parking.city}</Text>
          </View>
          <MonoId value={parking.id} />
        </View>
      </View>

      <View style={p_.actionsRow}>
        {parking.status === "ACTIVE" && (
          <Btn variant="danger" size="sm" onPress={() => setShowSuspend(true)}>Suspender</Btn>
        )}
        {parking.status === "SUSPENDED" && (
          <Btn variant="primary" size="sm">Reactivar</Btn>
        )}
        {parking.status === "PENDING_APPROVAL" && (
          <>
            <Btn variant="primary" size="sm">Aprobar</Btn>
            <Btn variant="secondary" size="sm">Solicitar info</Btn>
            <Btn variant="danger" size="sm">Rechazar</Btn>
          </>
        )}
      </View>

      <Tabs tabs={["Resumen", "Reservas", "Finanzas", "Penalizaciones", "Configuración", "Actividad"]} active={tab} onChange={setTab} />

      {tab === "Resumen" && (
        <View style={{ gap: 12 }}>
          <Card style={{ padding: 16 }}>
            <Text style={p_.sectionLabel}>Datos generales</Text>
            <View style={p_.fieldsWrap}>
              <DetailField label="Nombre comercial" value={parking.name} />
              <DetailField label="Ciudad" value={parking.city} />
              <DetailField label="Dirección" value={parking.address} />
              <DetailField label="Alta" value={parking.createdAt} />
              <DetailField label="Capacidad física" value={`${parking.capacity} plazas`} />
              <DetailField label="Cap. marketplace" value={`${parking.marketplaceCapacity} plazas`} />
              <DetailField label="Comisión actual" value={`$${parking.commission} / reserva`} />
              <DetailField label="Reservas este mes" value={parking.reservasMonth} />
            </View>
            <Text style={[p_.sectionLabel, { marginTop: 8 }]}>Servicios</Text>
            <View style={p_.chipsRow}>
              {parking.services.length === 0 ? (
                <Text style={p_.metaText}>Sin servicios cargados</Text>
              ) : (
                parking.services.map((sv) => (
                  <View key={sv} style={p_.chip}>
                    <Text style={p_.chipText}>{sv}</Text>
                  </View>
                ))
              )}
            </View>
          </Card>

          {parking.score != null && (
            <Card style={{ padding: 16 }}>
              <Text style={p_.sectionLabel}>Score operacional</Text>
              <Text style={[p_.scoreBig, { color: parking.score >= 80 ? colors.emerald : parking.score >= 60 ? colors.amber : colors.red }]}>
                {parking.score}<Text style={p_.scoreOf100}> /100</Text>
              </Text>
              <View style={{ gap: 8, marginTop: 8 }}>
                {scoreFactors.map(([label, val]) => (
                  <View key={label}>
                    <View style={p_.progressLabelRow}>
                      <Text style={p_.progressLabel}>{label}</Text>
                      <Text style={p_.progressValue}>{val}%</Text>
                    </View>
                    <ProgressBar pct={val} color={val >= 80 ? colors.emerald : val >= 60 ? colors.amber : colors.red} />
                  </View>
                ))}
              </View>
            </Card>
          )}

          {parking.rating && (
            <Card style={{ padding: 16 }}>
              <Text style={p_.sectionLabel}>Rating</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Feather name="star" size={18} color={colors.amber} />
                <Text style={p_.ratingValue}>{parking.rating}</Text>
                <Text style={p_.metaText}>/ 5.0</Text>
              </View>
            </Card>
          )}

          <Card style={{ padding: 16, gap: 8 }}>
            <Text style={p_.sectionLabel}>Acciones</Text>
            <Btn variant="secondary" size="sm">Modificar comisión</Btn>
            <Btn variant="secondary" size="sm">Agregar nota interna</Btn>
            <Btn variant="secondary" size="sm">Solicitar información</Btn>
            <Btn variant="secondary" size="sm">Pausar reservas</Btn>
          </Card>
        </View>
      )}

      {tab === "Finanzas" && (
        <View style={{ gap: 12 }}>
          <View style={p_.statGrid}>
            <Card style={p_.finCard}>
              <Text style={p_.statLabel}>Comisión actual</Text>
              <Text style={[p_.finValue, { color: colors.blue }]}>${parking.commission}</Text>
              <Text style={p_.metaText}>por reserva completada</Text>
            </Card>
            <Card style={p_.finCard}>
              <Text style={p_.statLabel}>Comisiones este mes</Text>
              <Text style={[p_.finValue, { color: colors.emerald }]}>${(parking.reservasMonth * parking.commission).toLocaleString()}</Text>
              <Text style={p_.metaText}>{parking.reservasMonth} × ${parking.commission}</Text>
            </Card>
          </View>
          <Card style={{ padding: 16 }}>
            <Text style={p_.statLabel}>Estado liquidación</Text>
            <Text style={[p_.finValue, { color: colors.amber, fontSize: 16 }]}>PENDIENTE</Text>
            <Text style={p_.metaText}>Período actual</Text>
          </Card>
          <Card style={{ padding: 16 }}>
            <Text style={p_.sectionLabel}>Historial de cambios de comisión</Text>
            <View style={{ gap: 8 }}>
              {commissionHistory.length === 0 && (
                <Text style={p_.metaText}>Sin cambios registrados — usa la comisión estándar.</Text>
              )}
              {commissionHistory.map((h, i) => (
                <View key={i} style={p_.historyRow}>
                  <MonoId value={h.date} />
                  <Text style={p_.metaText}>{h.user}</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text style={p_.monoRed}>{h.prev}</Text>
                    <Text style={p_.metaText}>→</Text>
                    <Text style={p_.monoGreen}>{h.next}</Text>
                  </View>
                  <Text style={p_.metaText}>{h.reason}</Text>
                </View>
              ))}
            </View>
          </Card>
        </View>
      )}

      {tab !== "Resumen" && tab !== "Finanzas" && (
        <Card style={{ padding: 40, alignItems: "center" }}>
          <Text style={p_.metaText}>Vista {tab} disponible próximamente</Text>
        </Card>
      )}

      <ActionModal visible={showSuspend} onClose={() => setShowSuspend(false)}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 }}>
          <View style={[p_.modalIcon, { backgroundColor: alpha(colors.red, 15) }]}>
            <Feather name="alert-triangle" size={16} color={colors.red} />
          </View>
          <View>
            <Text style={p_.modalTitle}>Suspender estacionamiento</Text>
            <Text style={p_.metaText}>{parking.name}</Text>
          </View>
        </View>
        <Text style={p_.modalWarning}>
          Este parking no podrá recibir nuevas reservas mientras esté suspendido.
        </Text>
        <Text style={p_.fieldLabelBlock}>Motivo de suspensión *</Text>
        <Select value={suspendReason} onChange={setSuspendReason} options={suspendReasons} />
        <View style={p_.modalActions}>
          <Btn variant="secondary" onPress={() => setShowSuspend(false)}>Cancelar</Btn>
          <Btn variant="danger" disabled={!suspendReason} onPress={() => setShowSuspend(false)}>Confirmar suspensión</Btn>
        </View>
      </ActionModal>
    </Screen>
  );
}

const p_ = StyleSheet.create({
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 16 },
  statBox: { flexGrow: 1, flexBasis: "47%", padding: 14, borderRadius: 8, borderWidth: 1 },
  statCount: { fontSize: 20, fontWeight: "700" },
  statLabel: { fontSize: 11, color: colors.mutedForeground, marginTop: 2 },
  filters: { flexDirection: "row", gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitleWrap: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  rowTitle: { fontSize: 14, fontWeight: "600", color: colors.foreground },
  scoreText: { fontSize: 15, fontWeight: "700" },
  pendingBanner: { flexDirection: "row", alignItems: "center", gap: 8, padding: 14, borderRadius: 8, borderWidth: 1, borderColor: alpha(colors.amber, 25), backgroundColor: alpha(colors.amber, 6), marginTop: 12 },
  pendingText: { fontSize: 12, color: colors.amber, flex: 1 },

  header: { marginBottom: 12 },
  detailTitle: { fontSize: 18, fontWeight: "700", color: colors.foreground },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4, marginBottom: 4 },
  metaText: { fontSize: 12, color: colors.mutedForeground },
  actionsRow: { flexDirection: "row", gap: 8, marginBottom: 14, flexWrap: "wrap" },

  sectionLabel: { fontSize: 11, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 },
  fieldsWrap: { flexDirection: "row", flexWrap: "wrap" },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  chipText: { fontSize: 11, color: colors.mutedForeground },

  scoreBig: { fontSize: 32, fontWeight: "700" },
  scoreOf100: { fontSize: 14, color: colors.mutedForeground },
  progressLabelRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  progressLabel: { fontSize: 11, color: colors.mutedForeground },
  progressValue: { fontSize: 11, color: colors.foreground },
  ratingValue: { fontSize: 22, fontWeight: "700", color: colors.foreground },

  finCard: { flexGrow: 1, flexBasis: "47%", padding: 16 },
  finValue: { fontSize: 22, fontWeight: "700", marginVertical: 2 },
  historyRow: { padding: 10, borderRadius: 6, borderWidth: 1, borderColor: colors.border, backgroundColor: alpha(colors.muted, 60), gap: 4 },
  monoRed: { fontFamily: "monospace", fontSize: 12, color: colors.red },
  monoGreen: { fontFamily: "monospace", fontSize: 12, color: colors.emerald },

  modalIcon: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  modalTitle: { fontSize: 14, fontWeight: "700", color: colors.foreground },
  modalWarning: { fontSize: 12, color: colors.red, backgroundColor: alpha(colors.red, 6), borderWidth: 1, borderColor: alpha(colors.red, 20), padding: 10, borderRadius: 6, marginBottom: 14 },
  fieldLabelBlock: { fontSize: 11, color: colors.mutedForeground, marginBottom: 6 },
  modalActions: { flexDirection: "row", gap: 10, justifyContent: "flex-end", marginTop: 16 },
});
