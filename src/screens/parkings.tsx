import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  Modal,
  Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
  FieldLabel,
  LoadingBlock,
  ErrorBlock,
} from "../components";
import { parkingsApi, AdminParking } from "../api/admin.parkings.api";
import { ParkingReservationsTab, ParkingNotHonoredTab } from "./reservations";
import { ParkingSettingsTab, RateSummaryCard, EditSpotsModal } from "./parkingSettings";
import {
  DEFAULT_OPENING_HOURS,
  OpeningHoursEditor,
  ParkingHoursTab,
  validateOpeningHours,
} from "./parkingHours";
import { ParkingLocationPicker, ParkingLocationPreview } from "../maps/ParkingLocationPicker";
import { toGeoPoint, fromGeoPoint, sameCoords } from "../maps/geo";
import type { Coords } from "../location/useUserLocation";
import { useAsync } from "../hooks/useAsync";
import { useOwnParkingsShape } from "../hooks/useOwnParkingsShape";
import { useAuth } from "../auth/context";
import { useNav } from "../nav";
import { colors, alpha, MONO, themedStyles } from "../theme";

const statusOptions = [
  { value: "", label: "Todos los estados" },
  { value: "ACTIVE", label: "Activos" },
  { value: "PENDING_APPROVAL", label: "Pendiente aprobación" },
  { value: "SUSPENDED", label: "Suspendidos" },
];

const suspendReasons = [
  { value: "", label: "Seleccionar motivo" },
  { value: "Obras/Remodelaciones", label: "Obras/Remodelaciones" },
  {
    value: "Problema con las instalaciones",
    label: "Problema con las instalaciones",
  },
  { value: "Clausura", label: "Clausura" },
  { value: "Vacaciones", label: "Vacaciones" },
  { value: "Otros", label: "Otros" },
];

export function ParkingsScreen() {
  const { navigate } = useNav();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showNew, setShowNew] = useState(false);

  // The backend already scopes the list to the caller's own parkings.
  const state = useAsync(() => parkingsApi.list(), []);

  if (state.status === "loading")
    return (
      <Screen>
        <SectionHeader title="Estacionamientos" />
        <LoadingBlock />
      </Screen>
    );
  if (state.status === "error")
    return (
      <Screen>
        <SectionHeader title="Estacionamientos" />
        <ErrorBlock message={state.error} onRetry={state.reload} />
      </Screen>
    );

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

  if (parkings.length === 0)
    return (
      <Screen>
        <SectionHeader title="Estacionamientos" />
        <Card>
          <EmptyState
            icon="map-pin"
            title="Todavía no tenés estacionamientos"
            message="Creá tu primer estacionamiento para empezar a gestionar reservas."
            action={
              <Btn variant="primary" onPress={() => setShowNew(true)}>
                + Crear estacionamiento
              </Btn>
            }
          />
        </Card>
        <NewParkingModal
          visible={showNew}
          onClose={() => setShowNew(false)}
          onCreated={() => {
            setShowNew(false);
            state.reload();
          }}
        />
      </Screen>
    );

  return (
    <Screen>
      <SectionHeader
        title="Estacionamientos"
        subtitle={`${parkings.length} registrados en la plataforma`}
        actions={
          <Btn variant="primary" size="sm" onPress={() => setShowNew(true)}>
            + Nuevo
          </Btn>
        }
      />
      <View style={p_.statGrid}>
        <View
          style={[
            p_.statBox,
            {
              backgroundColor: alpha(colors.emerald, 6),
              borderColor: alpha(colors.emerald, 20),
            },
          ]}
        >
          <Text style={[p_.statCount, { color: colors.emerald }]}>
            {counts.active}
          </Text>
          <Text style={p_.statLabel}>Activos</Text>
        </View>
        <View
          style={[
            p_.statBox,
            {
              backgroundColor: alpha(colors.amber, 6),
              borderColor: alpha(colors.amber, 20),
            },
          ]}
        >
          <Text style={[p_.statCount, { color: colors.amber }]}>
            {counts.pending}
          </Text>
          <Text style={p_.statLabel}>Pend. aprobación</Text>
        </View>
        <View
          style={[
            p_.statBox,
            {
              backgroundColor: alpha(colors.red, 6),
              borderColor: alpha(colors.red, 20),
            },
          ]}
        >
          <Text style={[p_.statCount, { color: colors.red }]}>
            {counts.suspended}
          </Text>
          <Text style={p_.statLabel}>Suspendidos</Text>
        </View>
        <View
          style={[
            p_.statBox,
            {
              backgroundColor: alpha(colors.blue, 6),
              borderColor: alpha(colors.blue, 20),
            },
          ]}
        >
          <Text style={[p_.statCount, { color: colors.blue }]}>
            {parkings.length}
          </Text>
          <Text style={p_.statLabel}>Total</Text>
        </View>
      </View>

      <Card>
        <View style={p_.filters}>
          <Input
            placeholder="Buscar por nombre o ciudad..."
            value={search}
            onChangeText={setSearch}
            style={{ flex: 1 }}
          />
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            options={statusOptions}
          />
        </View>
        {filtered.length === 0 ? (
          <EmptyState
            icon="search"
            title="Sin resultados"
            message="No hay estacionamientos para estos filtros."
          />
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
              subtitle={
                <View style={{ gap: 2 }}>
                  <Text style={p_.rowSubtitleLine} numberOfLines={1}>
                    {pk.city} · {pk.reservasMonth} reservas/mes
                  </Text>
                  <Text style={p_.rowSubtitleLine} numberOfLines={1}>
                    <Text style={p_.rowOccupancy}>
                      {pk.marketplaceReserved} de {pk.marketplaceCapacity}
                    </Text>{" "}
                    reservados (marketplace)
                  </Text>
                </View>
              }
              trailing={
                pk.score != null ? (
                  <Text
                    style={[
                      p_.scoreText,
                      {
                        color:
                          pk.score >= 80
                            ? colors.emerald
                            : pk.score >= 60
                              ? colors.amber
                              : colors.red,
                      },
                    ]}
                  >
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
            {counts.pending} estacionamiento{counts.pending > 1 ? "s" : ""}{" "}
            pendiente{counts.pending > 1 ? "s" : ""} de aprobación
          </Text>
        </View>
      )}

      <NewParkingModal
        visible={showNew}
        onClose={() => setShowNew(false)}
        onCreated={() => {
          setShowNew(false);
          state.reload();
        }}
      />
    </Screen>
  );
}

const emptyForm = {
  name: "",
  city: "",
  address: "",
  capacity: "",
  marketplaceCapacity: "",
};

// Field limits — keep values sane and avoid giant strings / numbers.
const LIMITS = {
  name: { min: 2, max: 80 },
  city: { min: 2, max: 60 },
  address: { min: 5, max: 120 },
  capacityDigits: 5, // <= 99999
};

const onlyDigits = (v: string) => v.replace(/[^0-9]/g, "");

function validateForm(form: typeof emptyForm) {
  const e: Partial<Record<keyof typeof emptyForm, string>> = {};
  const name = form.name.trim();
  const city = form.city.trim();
  const address = form.address.trim();
  const capacity = Number(form.capacity);
  const marketplace =
    form.marketplaceCapacity === ""
      ? capacity
      : Number(form.marketplaceCapacity);

  if (name.length < LIMITS.name.min) e.name = "El nombre es obligatorio.";
  else if (name.length > LIMITS.name.max)
    e.name = `Máximo ${LIMITS.name.max} caracteres.`;

  if (city.length < LIMITS.city.min) e.city = "La ciudad es obligatoria.";
  else if (city.length > LIMITS.city.max)
    e.city = `Máximo ${LIMITS.city.max} caracteres.`;

  if (address.length < LIMITS.address.min)
    e.address = "La dirección es obligatoria.";
  else if (address.length > LIMITS.address.max)
    e.address = `Máximo ${LIMITS.address.max} caracteres.`;

  if (!Number.isInteger(capacity) || capacity <= 0)
    e.capacity = "Ingresá un número mayor a 0.";

  if (!Number.isInteger(marketplace) || marketplace < 0)
    e.marketplaceCapacity = "Ingresá un número válido.";
  else if (Number.isInteger(capacity) && marketplace > capacity)
    e.marketplaceCapacity = "No puede superar la capacidad física.";

  return e;
}

// Full-screen map picker. A MapLibre view can't be clipped reliably inside a
// Modal + ScrollView on Android (its GL surface bleeds through), so the map
// always lives in its own screen-filling Modal with no scroll container.
function MapPickerModal({
  visible,
  initial,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  initial: Coords | null;
  onConfirm: (c: Coords) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [pending, setPending] = useState<Coords | null>(initial);

  useEffect(() => {
    if (visible) setPending(initial);
  }, [visible]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={[mp_.root, { paddingTop: insets.top }]}>
        <View style={mp_.header}>
          <Pressable onPress={onClose} style={mp_.headerBtn} hitSlop={8}>
            <Feather name="x" size={20} color={colors.foreground} />
          </Pressable>
          <Text style={mp_.headerTitle}>Ubicación del estacionamiento</Text>
        </View>

        <ParkingLocationPicker
          value={pending}
          onChange={setPending}
          style={{ flex: 1 }}
        />

        <View style={[mp_.footer, { paddingBottom: insets.bottom + 12 }]}>
          <Text style={mp_.coords}>
            {pending ? "Ubicación marcada en el mapa" : "Tocá el mapa para marcar el punto"}
          </Text>
          <Btn
            variant="primary"
            disabled={!pending}
            onPress={() => {
              if (pending) onConfirm(pending);
              onClose();
            }}
          >
            Confirmar ubicación
          </Btn>
        </View>
      </View>
    </Modal>
  );
}

// Tappable row that opens the map picker. No coordinates — a non-technical user
// can't read them; the map itself (here, or the preview in the detail screen) is
// how they check the spot.
function LocationField({
  value,
  error,
  onPress,
}: {
  value: Coords | null;
  error?: string;
  onPress: () => void;
}) {
  return (
    <>
      <Pressable onPress={onPress} style={p_.mapPickBtn}>
        <Feather name="map-pin" size={16} color={colors.primary} />
        <Text style={p_.mapPickText}>
          {value ? "Ubicación marcada  ·  Cambiar" : "Marcar en el mapa"}
        </Text>
        <Feather
          name="chevron-right"
          size={16}
          color={colors.mutedForeground}
          style={{ marginLeft: "auto" }}
        />
      </Pressable>
      {error && <Text style={p_.fieldError}>{error}</Text>}
    </>
  );
}

function NewParkingModal({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { principal } = useAuth();
  const [form, setForm] = useState(emptyForm);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [hours, setHours] = useState(DEFAULT_OPENING_HOURS);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const set = (key: keyof typeof emptyForm) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const setNum =
    (key: "capacity" | "marketplaceCapacity", digits: number) =>
    (value: string) =>
      setForm((prev) => ({
        ...prev,
        [key]: onlyDigits(value).slice(0, digits),
      }));

  const errors = validateForm(form);
  const locationError = !coords ? "Marcá la ubicación en el mapa." : undefined;
  const hoursError = validateOpeningHours(hours);
  const valid = Object.keys(errors).length === 0 && !locationError && !hoursError;
  const err = (key: keyof typeof emptyForm) =>
    showErrors ? errors[key] : undefined;

  const submit = async () => {
    if (!valid) {
      setShowErrors(true);
      return;
    }
    setBusy(true);
    try {
      await parkingsApi.create({
        name: form.name.trim(),
        city: form.city.trim(),
        address: form.address.trim(),
        capacity: Number(form.capacity),
        marketplaceCapacity:
          form.marketplaceCapacity === ""
            ? Number(form.capacity)
            : Number(form.marketplaceCapacity),
        location: toGeoPoint(coords!),
        openingHours: hours,
      });
      setForm(emptyForm);
      setCoords(null);
      setHours(DEFAULT_OPENING_HOURS);
      setShowErrors(false);
      onCreated();
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    setForm(emptyForm);
    setCoords(null);
    setHours(DEFAULT_OPENING_HOURS);
    setShowErrors(false);
    onClose();
  };

  return (
    <>
      <ActionModal visible={visible} onClose={close}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: 12,
          }}
        >
          <View
            style={[
              p_.modalIcon,
              { backgroundColor: alpha(colors.primary, 15) },
            ]}
          >
            <Feather name="plus" size={16} color={colors.primary} />
          </View>
          <View>
            <Text style={p_.modalTitle}>Nuevo estacionamiento</Text>
            <Text style={p_.metaText}>
              Se creará como pendiente de aprobación
            </Text>
          </View>
        </View>

        <ScrollView
          style={{ maxHeight: 380 }}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[p_.metaText, { marginBottom: 4 }]}>
            Se registrará a tu nombre ({principal.name}).
          </Text>
          <Text style={[p_.fieldLabelBlock, { marginTop: 12 }]}>Nombre *</Text>
          <Input
            placeholder="Parking Centro"
            value={form.name}
            onChangeText={set("name")}
            maxLength={LIMITS.name.max}
          />
          {err("name") && <Text style={p_.fieldError}>{err("name")}</Text>}
          <Text style={[p_.fieldLabelBlock, { marginTop: 12 }]}>Ciudad *</Text>
          <Input
            placeholder="CABA"
            value={form.city}
            onChangeText={set("city")}
            maxLength={LIMITS.city.max}
          />
          {err("city") && <Text style={p_.fieldError}>{err("city")}</Text>}
          <Text style={[p_.fieldLabelBlock, { marginTop: 12 }]}>
            Dirección *
          </Text>
          <Input
            placeholder="Av. Corrientes 1234"
            value={form.address}
            onChangeText={set("address")}
            maxLength={LIMITS.address.max}
          />
          {err("address") && (
            <Text style={p_.fieldError}>{err("address")}</Text>
          )}
          <FieldLabel
            style={{ marginTop: 12 }}
            label="Capacidad física"
            required
            tooltip="Cantidad total de lugares que tiene el estacionamiento, se usen o no en la app."
          />
          <Input
            placeholder=""
            keyboardType="numeric"
            value={form.capacity}
            onChangeText={setNum("capacity", LIMITS.capacityDigits)}
            maxLength={LIMITS.capacityDigits}
          />
          {err("capacity") && (
            <Text style={p_.fieldError}>{err("capacity")}</Text>
          )}
          <FieldLabel
            style={{ marginTop: 12 }}
            label="Capacidad disponible en la app"
            tooltip="Cuántos de esos lugares se pueden reservar desde la app. Puede ser menor a la capacidad física."
          />
          <Input
            placeholder=""
            keyboardType="numeric"
            value={form.marketplaceCapacity}
            onChangeText={setNum("marketplaceCapacity", LIMITS.capacityDigits)}
            maxLength={LIMITS.capacityDigits}
          />
          {err("marketplaceCapacity") && (
            <Text style={p_.fieldError}>{err("marketplaceCapacity")}</Text>
          )}

          <Text style={[p_.fieldLabelBlock, { marginTop: 12 }]}>
            Ubicación en el mapa *
          </Text>
          <LocationField
            value={coords}
            error={showErrors ? locationError : undefined}
            onPress={() => setMapOpen(true)}
          />

          <Text style={[p_.fieldLabelBlock, { marginTop: 12 }]}>
            Días y horarios de apertura *
          </Text>
          <OpeningHoursEditor value={hours} onChange={setHours} />
          {showErrors && hoursError && (
            <Text style={p_.fieldError}>{hoursError}</Text>
          )}
        </ScrollView>

        <View style={p_.modalActions}>
          <Btn variant="secondary" onPress={close}>
            Cancelar
          </Btn>
          <Btn variant="primary" disabled={busy} onPress={submit}>
            Crear estacionamiento
          </Btn>
        </View>
      </ActionModal>

      <MapPickerModal
        visible={mapOpen}
        initial={coords}
        onConfirm={setCoords}
        onClose={() => setMapOpen(false)}
      />
    </>
  );
}

// Occupancy-square color: green while there's plenty of time left, amber
// once it's getting close, red at 10 minutes or less (includes overdue —
// a negative minutesRemaining is just as urgent).
function occupancySquareColor(minutesRemaining: number): string {
  if (minutesRemaining > 30) return colors.emerald;
  if (minutesRemaining > 10) return colors.amber;
  return colors.red;
}

export function ParkingDetailScreen() {
  const { params, back, navigate } = useNav();
  const { principal } = useAuth();
  const [tab, setTab] = useState("Resumen");
  const [showSuspend, setShowSuspend] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");
  const [showDelete, setShowDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pin, setPin] = useState<Coords | null>(null);
  const [savingPin, setSavingPin] = useState(false);
  // What "Configuración" saved since the last load. Merged in instead of
  // reloading, which would drop unsaved edits in the tab's other form.
  const [saved, setSaved] = useState<AdminParking | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [editSpots, setEditSpots] = useState(false);
  const [showNewParking, setShowNewParking] = useState(false);
  // Only relevant to show the "add another parking" shortcut when this
  // parking IS the single-parking home — a multi-parking owner already has
  // "Estacionamientos" for that.
  const parkingsShape = useOwnParkingsShape(principal.id);

  const state = useAsync(() => parkingsApi.getById(String(params.id)), [params.id]);

  // Re-sync the local pin whenever the parking (re)loads — after a save, reload
  // brings the persisted point back and "Guardar" disables again.
  useEffect(() => {
    if (state.status === "success") {
      setPin(fromGeoPoint(state.data.location));
      setSaved(null);
    }
  }, [state.status]);

  if (state.status === "loading")
    return (
      <Screen>
        <LoadingBlock />
      </Screen>
    );
  if (state.status === "error")
    return (
      <Screen>
        <ErrorBlock message={state.error} onRetry={state.reload} />
      </Screen>
    );

  const parking = { ...state.data, ...saved };
  const isSingleParkingHome = parkingsShape.shape?.kind === "single";
  const occupancyCounts = parking.activeReservations.reduce(
    (acc, r) => {
      const color = occupancySquareColor(r.minutesRemaining);
      if (color === colors.emerald) acc.green++;
      else if (color === colors.amber) acc.amber++;
      else acc.red++;
      return acc;
    },
    { green: 0, amber: 0, red: 0 },
  );

  const confirmSuspend = async () => {
    setBusy(true);
    try {
      await parkingsApi.updateStatus(parking.id, "SUSPENDED", suspendReason);
      setShowSuspend(false);
      setSuspendReason("");
      state.reload();
    } finally {
      setBusy(false);
    }
  };

  const reactivate = async () => {
    setBusy(true);
    try {
      await parkingsApi.updateStatus(parking.id, "ACTIVE");
      state.reload();
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      // La eliminación real está deshabilitada por ahora: el backend solo
      // registra la solicitud (PARKING_DELETE_REQUESTED). Para eliminar de
      // verdad hay que reactivar el bloque comentado en parkings.service.ts.
      await parkingsApi.remove(parking.id);
      setShowDelete(false);
      Alert.alert(
        "Solicitud registrada",
        "El estacionamiento será eliminado a la brevedad.",
      );
      // back();  // no navegamos: el estacionamiento sigue existiendo por ahora
    } finally {
      setBusy(false);
    }
  };

  const savedPin = fromGeoPoint(parking.location);
  const pinMoved = pin != null && !sameCoords(pin, savedPin);

  const savePin = async () => {
    if (!pin) return;
    setSavingPin(true);
    try {
      await parkingsApi.updateLocation(parking.id, toGeoPoint(pin));
      state.reload();
    } finally {
      setSavingPin(false);
    }
  };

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
            <Text style={p_.metaText}>
              {parking.address}, {parking.city}
            </Text>
          </View>
          <MonoId value={parking.id} />
        </View>
      </View>

      {parking.status === "PENDING_APPROVAL" && (
        <View
          style={[
            p_.pendingBanner,
            { marginTop: 0, marginBottom: 12, alignItems: "flex-start" },
          ]}
        >
          <Feather
            name="clock"
            size={14}
            color={colors.amber}
            style={{ marginTop: 1 }}
          />
          <Text style={p_.pendingText}>
            Pendiente de aprobación. La revisión se realiza de forma externa: en
            1 a 3 días hábiles la solicitud será aprobada.
          </Text>
        </View>
      )}

      {isSingleParkingHome && (
        <View style={p_.actionsRow}>
          <Btn
            variant="secondary"
            size="sm"
            onPress={() => setShowNewParking(true)}
          >
            + Agregar otro estacionamiento
          </Btn>
        </View>
      )}

      {!parking.openingHours && tab !== "Horarios" && (
        <Pressable
          onPress={() => setTab("Horarios")}
          style={[
            p_.pendingBanner,
            { marginTop: 0, marginBottom: 12, alignItems: "flex-start" },
          ]}
        >
          <Feather
            name="clock"
            size={14}
            color={colors.amber}
            style={{ marginTop: 1 }}
          />
          <Text style={[p_.pendingText, { flex: 1 }]}>
            Cargá los días y horarios de apertura (o si abrís las 24 horas) para
            que no te reserven cuando está cerrado. Tocá acá para cargarlos.
          </Text>
        </Pressable>
      )}

      <Tabs
        tabs={[
          "Resumen",
          "Horarios",
          "Ubicación",
          "Reservas",
          "Penalizaciones",
          "Configuración",
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "Resumen" && (
        <View style={{ gap: 12 }}>
          <Card style={{ padding: 16 }}>
            <View style={p_.cardHeaderRow}>
              <Text style={p_.sectionLabel}>Datos generales</Text>
              <Pressable
                onPress={() => setEditSpots(true)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Editar plazas"
                style={({ pressed }) => [p_.pencilBtn, pressed && { opacity: 0.6 }]}
              >
                <Feather name="edit-2" size={15} color={colors.foreground} />
              </Pressable>
            </View>
            <View style={p_.fieldsWrap}>
              <DetailField label="Nombre comercial" value={parking.name} />
              <DetailField label="Ciudad" value={parking.city} />
              <DetailField label="Dirección" value={parking.address} />
              <DetailField label="Alta" value={parking.createdAt} />
              <DetailField
                label="Plazas totales"
                value={`${parking.capacity} plazas`}
              />
              <DetailField
                label="Plazas para la app"
                value={`${parking.marketplaceCapacity} plazas`}
              />
              <DetailField
                label="Reservas este mes"
                value={parking.reservasMonth}
              />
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

          <RateSummaryCard
            parking={parking}
            onEdit={() => setTab("Configuración")}
          />

          <Card style={{ padding: 16 }}>
            <Text style={p_.sectionLabel}>Ocupación en tiempo real</Text>
            {parking.activeReservations.length === 0 ? (
              <Text style={p_.metaText}>
                No hay vehículos estacionados en este momento.
              </Text>
            ) : (
              <>
                <View style={p_.occupancyLegendRow}>
                  <View style={p_.occupancyLegendItem}>
                    <View
                      style={[p_.occupancyCountBadge, { backgroundColor: colors.emerald }]}
                    >
                      <Text style={p_.occupancyCountText}>{occupancyCounts.green}</Text>
                    </View>
                    <Text style={p_.metaText}>Más de 30 min</Text>
                  </View>
                  <View style={p_.occupancyLegendItem}>
                    <View
                      style={[p_.occupancyCountBadge, { backgroundColor: colors.amber }]}
                    >
                      <Text style={p_.occupancyCountText}>{occupancyCounts.amber}</Text>
                    </View>
                    <Text style={p_.metaText}>10 a 30 min</Text>
                  </View>
                  <View style={p_.occupancyLegendItem}>
                    <View
                      style={[p_.occupancyCountBadge, { backgroundColor: colors.red }]}
                    >
                      <Text style={p_.occupancyCountText}>{occupancyCounts.red}</Text>
                    </View>
                    <Text style={p_.metaText}>10 min o menos</Text>
                  </View>
                </View>
                <View style={p_.occupancyGrid}>
                  {parking.activeReservations.map((r) => (
                    <Pressable
                      key={r.id}
                      onPress={() =>
                        navigate("reservation-detail", { id: r.id })
                      }
                      style={[
                        p_.occupancySquare,
                        { backgroundColor: occupancySquareColor(r.minutesRemaining) },
                      ]}
                    >
                      <Text style={p_.occupancyPlate} numberOfLines={1}>
                        {r.plate}
                      </Text>
                      <Text style={p_.occupancyCarLine} numberOfLines={1}>
                        {[r.brand, r.model].filter(Boolean).join(" ") || "—"}
                      </Text>
                      <Text style={p_.occupancyMinutes}>{r.minutesRemaining}m</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </Card>

          {parking.score != null && (
            <Card style={{ padding: 16 }}>
              <Text style={p_.sectionLabel}>Score operacional</Text>
              <Text
                style={[
                  p_.scoreBig,
                  {
                    color:
                      parking.score >= 80
                        ? colors.emerald
                        : parking.score >= 60
                          ? colors.amber
                          : colors.red,
                  },
                ]}
              >
                {parking.score}
                <Text style={p_.scoreOf100}> /100</Text>
              </Text>
              <View style={{ gap: 8, marginTop: 8 }}>
                {scoreFactors.map(([label, val]) => (
                  <View key={label}>
                    <View style={p_.progressLabelRow}>
                      <Text style={p_.progressLabel}>{label}</Text>
                      <Text style={p_.progressValue}>{val}%</Text>
                    </View>
                    <ProgressBar
                      pct={val}
                      color={
                        val >= 80
                          ? colors.emerald
                          : val >= 60
                            ? colors.amber
                            : colors.red
                      }
                    />
                  </View>
                ))}
              </View>
            </Card>
          )}

          {parking.rating && (
            <Card style={{ padding: 16 }}>
              <Text style={p_.sectionLabel}>Rating</Text>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Feather name="star" size={18} color={colors.amber} />
                <Text style={p_.ratingValue}>{parking.rating}</Text>
                <Text style={p_.metaText}>/ 5.0</Text>
              </View>
            </Card>
          )}

          <Card style={{ padding: 16, gap: 8 }}>
            <Text style={p_.sectionLabel}>Acciones</Text>
            <Btn variant="secondary" size="sm">
              Agregar nota interna
            </Btn>
            <Btn variant="secondary" size="sm">
              Solicitar información
            </Btn>
            <Btn variant="secondary" size="sm">
              Pausar reservas
            </Btn>
          </Card>
        </View>
      )}

      {tab === "Horarios" && (
        <ParkingHoursTab
          parkingId={parking.id}
          openingHours={parking.openingHours}
          onSaved={state.reload}
        />
      )}

      {tab === "Reservas" && (
        <View style={{ gap: 12 }}>
          <ParkingReservationsTab parkingId={parking.id} />
        </View>
      )}

      {tab === "Penalizaciones" && <ParkingNotHonoredTab parkingId={parking.id} />}

      {tab === "Configuración" && (
        <ParkingSettingsTab
          parking={parking}
          onSaved={setSaved}
          busy={busy}
          onSuspend={() => setShowSuspend(true)}
          onReactivate={reactivate}
          onDelete={() => setShowDelete(true)}
        />
      )}


      {tab === "Ubicación" && (
        <View style={{ gap: 12 }}>
          <Card style={{ padding: 16 }}>
            <Text style={p_.sectionLabel}>Ubicación en el mapa</Text>
            {!savedPin && (
              <Text style={[p_.metaText, { marginBottom: 8 }]}>
                Este estacionamiento no tiene ubicación registrada.
              </Text>
            )}
            {pin ? (
              <ParkingLocationPreview
                value={pin}
                height={200}
                onPress={() => setMapOpen(true)}
              />
            ) : (
              <LocationField value={pin} onPress={() => setMapOpen(true)} />
            )}
            <View
              style={{
                flexDirection: "row",
                gap: 8,
                marginTop: 12,
                flexWrap: "wrap",
              }}
            >
              <Btn
                variant="primary"
                size="sm"
                disabled={!pinMoved || savingPin}
                onPress={savePin}
              >
                {savingPin ? "Guardando…" : "Guardar ubicación"}
              </Btn>
            </View>
            {pinMoved && (
              <Text style={[p_.metaText, { marginTop: 8 }]}>
                Guardá para aplicar la nueva ubicación.
              </Text>
            )}
          </Card>
        </View>
      )}

      {tab !== "Resumen" &&
        tab !== "Reservas" &&
        tab !== "Configuración" &&
        tab !== "Penalizaciones" &&
        tab !== "Horarios" &&
        tab !== "Ubicación" && (
        <Card style={{ padding: 40, alignItems: "center" }}>
          <Text style={p_.metaText}>Vista {tab} disponible próximamente</Text>
        </Card>
      )}

      <EditSpotsModal
        parking={parking}
        visible={editSpots}
        onClose={() => setEditSpots(false)}
        onSaved={setSaved}
      />

      <ActionModal visible={showSuspend} onClose={() => setShowSuspend(false)}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: 12,
          }}
        >
          <View
            style={[p_.modalIcon, { backgroundColor: alpha(colors.amber, 15) }]}
          >
            <Feather name="alert-triangle" size={16} color={colors.amber} />
          </View>
          <View>
            <Text style={p_.modalTitle}>Suspender estacionamiento</Text>
            <Text style={p_.metaText}>{parking.name}</Text>
          </View>
        </View>
        <Text style={p_.modalWarning}>
          Este parking no podrá recibir nuevas reservas mientras esté
          suspendido.
        </Text>
        <Text style={p_.fieldLabelBlock}>Motivo de suspensión *</Text>
        <Select
          value={suspendReason}
          onChange={setSuspendReason}
          options={suspendReasons}
        />
        <View style={p_.modalActions}>
          <Btn variant="secondary" onPress={() => setShowSuspend(false)}>
            Cancelar
          </Btn>
          <Btn
            variant="warning"
            disabled={!suspendReason || busy}
            onPress={confirmSuspend}
          >
            Confirmar suspensión
          </Btn>
        </View>
      </ActionModal>

      <ActionModal visible={showDelete} onClose={() => setShowDelete(false)}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: 12,
          }}
        >
          <View
            style={[p_.modalIcon, { backgroundColor: alpha(colors.red, 15) }]}
          >
            <Feather name="trash-2" size={16} color={colors.red} />
          </View>
          <View>
            <Text style={p_.modalTitle}>Eliminar estacionamiento</Text>
            <Text style={p_.metaText}>{parking.name}</Text>
          </View>
        </View>
        <Text style={p_.modalWarning}>
          Se solicitará la eliminación del estacionamiento y de todos sus datos
          asociados (reservas, incidencias, penalizaciones, liquidaciones,
          empleados). La baja se procesa a la brevedad.
        </Text>
        <View style={p_.modalActions}>
          <Btn variant="secondary" onPress={() => setShowDelete(false)}>
            Cancelar
          </Btn>
          <Btn variant="danger" disabled={busy} onPress={confirmDelete}>
            Solicitar eliminación
          </Btn>
        </View>
      </ActionModal>

      <MapPickerModal
        visible={mapOpen}
        initial={pin}
        onConfirm={setPin}
        onClose={() => setMapOpen(false)}
      />

      <NewParkingModal
        visible={showNewParking}
        onClose={() => setShowNewParking(false)}
        onCreated={() => {
          setShowNewParking(false);
          // Now that a 2nd parking exists, "Estacionamientos" is a real list
          // — go there so it's immediately visible instead of staying on
          // this one parking's page.
          navigate("parkings");
        }}
      />
    </Screen>
  );
}

const p_ = themedStyles(() => StyleSheet.create({
  statGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 16,
  },
  statBox: {
    flexGrow: 1,
    flexBasis: "47%",
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
  },
  statCount: { fontSize: 20, fontWeight: "700" },
  statLabel: { fontSize: 11, color: colors.mutedForeground, marginTop: 2 },
  filters: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  rowTitle: { fontSize: 14, fontWeight: "600", color: colors.foreground },
  rowSubtitleLine: { fontSize: 12, color: colors.mutedForeground },
  rowOccupancy: { fontSize: 12, fontWeight: "700", color: colors.foreground },
  scoreText: { fontSize: 15, fontWeight: "700" },
  pendingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: alpha(colors.amber, 25),
    backgroundColor: alpha(colors.amber, 6),
    marginTop: 12,
  },
  pendingText: { fontSize: 12, color: colors.amber, flex: 1 },

  header: { marginBottom: 12 },
  detailTitle: { fontSize: 18, fontWeight: "700", color: colors.foreground },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 4,
    marginBottom: 4,
  },
  metaText: { fontSize: 12, color: colors.mutedForeground },
  actionsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
    flexWrap: "wrap",
  },

  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.mutedForeground,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pencilBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 10,
  },
  fieldsWrap: { flexDirection: "row", flexWrap: "wrap" },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chipText: { fontSize: 11, color: colors.mutedForeground },

  occupancyLegendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
    marginBottom: 14,
  },
  occupancyLegendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  occupancyCountBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  occupancyCountText: { fontSize: 11, fontWeight: "800", color: colors.card },

  occupancyGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  occupancySquare: {
    width: 104,
    minHeight: 60,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    paddingVertical: 6,
    gap: 2,
  },
  occupancyPlate: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.card,
    fontFamily: MONO,
  },
  occupancyCarLine: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.card,
    opacity: 0.85,
  },
  occupancyMinutes: { fontSize: 10, fontWeight: "700", color: colors.card, opacity: 0.7 },

  scoreBig: { fontSize: 32, fontWeight: "700" },
  scoreOf100: { fontSize: 14, color: colors.mutedForeground },
  progressLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  progressLabel: { fontSize: 11, color: colors.mutedForeground },
  progressValue: { fontSize: 11, color: colors.foreground },
  ratingValue: { fontSize: 22, fontWeight: "700", color: colors.foreground },

  finValue: { fontSize: 22, fontWeight: "700", marginVertical: 2 },

  modalIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: { fontSize: 14, fontWeight: "700", color: colors.foreground },
  modalWarning: {
    fontSize: 12,
    color: colors.red,
    backgroundColor: alpha(colors.red, 6),
    borderWidth: 1,
    borderColor: alpha(colors.red, 20),
    padding: 10,
    borderRadius: 6,
    marginBottom: 14,
  },
  fieldLabelBlock: {
    fontSize: 11,
    color: colors.mutedForeground,
    marginBottom: 6,
  },
  fieldError: { fontSize: 11, color: colors.red, marginTop: 4 },
  mapPickBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: alpha(colors.primary, 6),
  },
  mapPickText: { fontSize: 13, color: colors.foreground },
  modalActions: {
    flexDirection: "row",
    gap: 10,
    justifyContent: "flex-end",
    marginTop: 16,
  },
}));

const mp_ = themedStyles(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerBtn: { padding: 6, borderRadius: 8 },
  headerTitle: { fontSize: 15, fontWeight: "600", color: colors.foreground },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  coords: {
    fontSize: 12,
    fontFamily: "monospace",
    color: colors.mutedForeground,
    textAlign: "center",
  },
}));
