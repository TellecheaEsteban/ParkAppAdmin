import { useState } from "react";
import { View, Text, StyleSheet, Alert, Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Card, Btn, Input, MoneyInput, Toggle, ActionModal } from "../components";
import { parkingsApi, AdminParking, ParkingRates } from "../api/admin.parkings.api";
import { colors, alpha, themedStyles } from "../theme";

const money = (n: number) => `$ ${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;

// ─── Rates form ───────────────────────────────────────────────────────────
// The tiers on top of the hourly price: the owner turns each one on or off. A
// tier that is off is stored as a null price (its hours are kept).
type TierKey = "halfDay" | "fullDay" | "week" | "month";

const TIERS: { key: TierKey; label: string; the: string; hasHours: boolean; pricePlaceholder: string }[] = [
  { key: "halfDay", label: "Media jornada", the: "la media jornada", hasHours: true, pricePlaceholder: "9.000" },
  { key: "fullDay", label: "Jornada completa", the: "la jornada completa", hasHours: true, pricePlaceholder: "15.000" },
  { key: "week", label: "Semana completa", the: "la semana completa", hasHours: false, pricePlaceholder: "60.000" },
  { key: "month", label: "Mes completo", the: "el mes completo", hasHours: false, pricePlaceholder: "200.000" },
];

// Digits-only strings (MoneyInput hands them back that way).
type TierForm = { on: boolean; hours: string; price: string };
type RateForm = { pricePerHour: string } & Record<TierKey, TierForm>;

const txt = (n: number | null | undefined) => (n != null ? String(Math.round(n)) : "");

function formFrom(p: AdminParking): RateForm {
  const tier = (price: number | null, hours = 0): TierForm => ({
    on: price != null,
    hours: hours ? String(Math.min(hours, 24)) : "",
    price: txt(price),
  });
  return {
    pricePerHour: txt(p.pricePerHour),
    halfDay: tier(p.halfDayPrice, p.halfDayHours ?? 12),
    fullDay: tier(p.fullDayPrice, p.fullDayHours ?? 24),
    week: tier(p.weekPrice),
    month: tier(p.monthPrice),
  };
}

/** Whole number from 1 to 24, or null. */
function hoursOf(v: string): number | null {
  if (!/^\d{1,2}$/.test(v)) return null;
  const n = Number(v);
  return n >= 1 && n <= 24 ? n : null;
}

const capital = (t: string) => t[0].toUpperCase() + t.slice(1);

function validateRates(f: RateForm): ParkingRates | string {
  const pricePerHour = Number(f.pricePerHour);
  if (!(pricePerHour > 0)) return "Ingresá un precio por hora mayor a 0.";

  let below: { the: string; price: number } | null = null;
  for (const t of TIERS) {
    const v = f[t.key];
    if (!v.on) continue;
    if (t.hasHours && hoursOf(v.hours) == null) return `${t.label}: las horas tienen que ser un número entero de 1 a 24.`;
    const price = Number(v.price);
    if (!(price > 0)) return `${t.label}: ingresá el precio o desactivá la tarifa.`;
    if (below && price < below.price) return `${capital(t.the)} no puede costar menos que ${below.the}.`;
    below = { the: t.the, price };
  }
  const halfDayHours = hoursOf(f.halfDay.hours);
  const fullDayHours = hoursOf(f.fullDay.hours);
  if (f.halfDay.on && f.fullDay.on && fullDayHours! <= halfDayHours!)
    return "La jornada completa tiene que durar más horas que la media jornada.";

  const priceOf = (k: TierKey) => (f[k].on ? Number(f[k].price) : null);
  return {
    pricePerHour,
    halfDayHours: halfDayHours ?? undefined,
    halfDayPrice: priceOf("halfDay"),
    fullDayHours: fullDayHours ?? undefined,
    fullDayPrice: priceOf("fullDay"),
    weekPrice: priceOf("week"),
    monthPrice: priceOf("month"),
  };
}

/** What the driver will be charged, in words, for the values being edited. */
function rateExplanation(f: RateForm): string {
  const price = (k: TierKey) => (f[k].price ? money(Number(f[k].price)) : "el precio que cargues");
  const half = f.halfDay.on ? (hoursOf(f.halfDay.hours) ?? 12) : null;
  const full = f.fullDay.on ? (hoursOf(f.fullDay.hours) ?? 24) : null;
  const out = ["Se cobra por hora, y cada hora empezada cuenta entera."];
  if (half != null && full != null) {
    out.push(`De más de ${half} h hasta ${full} h se cobra media jornada: ${price("halfDay")}.`);
  } else if (half != null) {
    out.push(`Media jornada: ${price("halfDay")} por cada ${half} h, y las horas que sobran se cobran por hora.`);
  }
  if (full != null) {
    out.push(`Jornada completa: ${price("fullDay")} por cada ${full} h, y las horas que sobran se cobran con las reglas anteriores.`);
  }
  if (f.week.on) out.push(`Desde 7 días, semana completa: ${price("week")} por semana, más el resto.`);
  if (f.month.on) out.push(`Desde 30 días, mes completo: ${price("month")} por mes, más el resto.`);
  if (out.length > 1) out.push("Una estadía más corta nunca cuesta más que la tarifa siguiente.");
  return out.join(" ");
}

// ─── Rate summary (read-only, "Resumen" tab) ──────────────────────────────
/** The parking's current rates; the pencil opens the editor ("Configuración"). */
export function RateSummaryCard({ parking, onEdit }: { parking: AdminParking; onEdit: () => void }) {
  const tiers: string[] = [];
  if (parking.halfDayPrice != null)
    tiers.push(`Media jornada (más de ${parking.halfDayHours ?? 12} h): ${money(parking.halfDayPrice)}`);
  if (parking.fullDayPrice != null)
    tiers.push(`Jornada completa (más de ${parking.fullDayHours ?? 24} h): ${money(parking.fullDayPrice)}`);
  if (parking.weekPrice != null) tiers.push(`Semana completa: ${money(parking.weekPrice)}`);
  if (parking.monthPrice != null) tiers.push(`Mes completo: ${money(parking.monthPrice)}`);

  return (
    <Card style={{ padding: 16 }}>
      <View style={c_.summaryHeader}>
        <Text style={c_.sectionLabel}>Tarifa</Text>
        <Pressable
          onPress={onEdit}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Editar tarifas"
          style={({ pressed }) => [c_.pencil, pressed && { opacity: 0.6 }]}
        >
          <Feather name="edit-2" size={15} color={colors.foreground} />
        </Pressable>
      </View>
      {parking.pricePerHour != null && parking.pricePerHour > 0 ? (
        <Text style={c_.summaryPrice}>{money(parking.pricePerHour)} / hora</Text>
      ) : (
        <Text style={c_.hint}>Todavía no cargaste el precio por hora: no se puede reservar.</Text>
      )}
      {tiers.map((t) => (
        <Text key={t} style={c_.summaryTier}>{t}</Text>
      ))}
      <Text style={[c_.hint, { marginTop: 6 }]}>Los cambios aplican solo a reservas nuevas.</Text>
    </Card>
  );
}

// ─── Spots form ───────────────────────────────────────────────────────────
/**
 * Total spots and spots bookable from the app. Used by the "Plazas" card in
 * Configuración and by the edit modal opened from Resumen (`onCancel` set:
 * shows a Cancelar button and calls `onSaved` once the save went through).
 */
function SpotsForm({ parking, onSaved, onCancel }: { parking: AdminParking; onSaved: (p: AdminParking) => void; onCancel?: () => void }) {
  const [total, setTotal] = useState(String(parking.capacity));
  const [app, setApp] = useState(String(parking.marketplaceCapacity));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const digits = (set: (v: string) => void) => (v: string) => {
    set(v.replace(/\D/g, "").slice(0, 5));
    setError(null);
  };
  const dirty = total !== String(parking.capacity) || app !== String(parking.marketplaceCapacity);

  const save = async () => {
    const capacity = Number(total);
    const marketplaceCapacity = Number(app);
    if (!(capacity > 0)) return setError("Ingresá un número de plazas mayor a 0.");
    if (app === "") return setError("Ingresá cuántas plazas se pueden reservar desde la app (puede ser 0).");
    if (marketplaceCapacity > capacity) return setError("Las plazas para la app no pueden superar el total de plazas.");
    setError(null);
    setSaving(true);
    try {
      const updated = await parkingsApi.updateCapacity(parking.id, { capacity, marketplaceCapacity });
      setTotal(String(updated.capacity));
      setApp(String(updated.marketplaceCapacity));
      onSaved(updated);
      Alert.alert("Plazas guardadas", "Las reservas que ya existen se mantienen.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron guardar las plazas.");
    } finally {
      setSaving(false);
    }
  };

  const step = (set: (v: string) => void, value: string, delta: number) => () => {
    set(String(Math.max(0, (Number(value) || 0) + delta)));
    setError(null);
  };

  return (
    <>
      <Text style={c_.fieldLabel}>Número de plazas</Text>
      <Text style={c_.hint}>Todos los lugares que tiene el estacionamiento.</Text>
      <View style={c_.stepRow}>
        <StepBtn icon="minus" label="Una plaza menos" onPress={step(setTotal, total, -1)} disabled={saving || Number(total) <= 1} />
        <View style={{ flex: 1 }}>
          <Input placeholder="40" value={total} onChangeText={digits(setTotal)} keyboardType="numeric" maxLength={5} editable={!saving} />
        </View>
        <StepBtn icon="plus" label="Una plaza más" onPress={step(setTotal, total, 1)} disabled={saving} />
      </View>
      <Text style={c_.fieldLabel}>Plazas disponibles para la app</Text>
      <Text style={c_.hint}>Cuántas de esas plazas se pueden reservar desde la app. Con 0 no recibís reservas nuevas.</Text>
      <View style={c_.stepRow}>
        <StepBtn icon="minus" label="Una plaza menos para la app" onPress={step(setApp, app, -1)} disabled={saving || Number(app) <= 0} />
        <View style={{ flex: 1 }}>
          <Input placeholder="10" value={app} onChangeText={digits(setApp)} keyboardType="numeric" maxLength={5} editable={!saving} />
        </View>
        <StepBtn icon="plus" label="Una plaza más para la app" onPress={step(setApp, app, 1)} disabled={saving || Number(app) >= Number(total)} />
      </View>
      {error && <Text style={c_.error}>{error}</Text>}
      <View style={[{ marginTop: 14 }, onCancel && c_.modalActions]}>
        {onCancel && (
          <Btn variant="secondary" disabled={saving} onPress={onCancel}>Cancelar</Btn>
        )}
        <Btn variant="primary" disabled={saving || !dirty} onPress={save}>
          {saving ? "Guardando…" : "Guardar plazas"}
        </Btn>
      </View>
    </>
  );
}

function StepBtn({ icon, label, onPress, disabled }: { icon: "plus" | "minus"; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [c_.stepBtn, disabled && { opacity: 0.35 }, pressed && { opacity: 0.6 }]}
    >
      <Feather name={icon} size={18} color={colors.foreground} />
    </Pressable>
  );
}

function SpotsCard({ parking, onSaved }: { parking: AdminParking; onSaved: (p: AdminParking) => void }) {
  return (
    <Card style={{ padding: 16 }}>
      <Text style={c_.sectionLabel}>Plazas</Text>
      <SpotsForm parking={parking} onSaved={onSaved} />
    </Card>
  );
}

/** "Datos generales" pencil in Resumen: edit the spots without leaving the tab. */
export function EditSpotsModal({
  parking,
  visible,
  onClose,
  onSaved,
}: {
  parking: AdminParking;
  visible: boolean;
  onClose: () => void;
  onSaved: (p: AdminParking) => void;
}) {
  return (
    <ActionModal visible={visible} onClose={onClose}>
      <Text style={c_.modalTitle}>Editar plazas</Text>
      <Text style={c_.hint}>{parking.name}</Text>
      {/* Mounted only while open, so it starts from the saved values every time. */}
      {visible && (
        <SpotsForm
          parking={parking}
          onCancel={onClose}
          onSaved={(p) => {
            onSaved(p);
            onClose();
          }}
        />
      )}
    </ActionModal>
  );
}

/**
 * "Configuración" tab of Mi cochera: the parking's spots and rates, and suspending /
 * reactivating / deleting it (the confirmation modals live in
 * ParkingDetailScreen, which passes the callbacks).
 */
export function ParkingSettingsTab({
  parking,
  onSaved,
  onSuspend,
  onReactivate,
  onDelete,
  busy,
}: {
  parking: AdminParking;
  onSaved: (updated: AdminParking) => void;
  onSuspend: () => void;
  onReactivate: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  const [form, setForm] = useState<RateForm>(() => formFrom(parking));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const setTier = (k: TierKey, patch: Partial<TierForm>) => {
    setForm((f) => ({ ...f, [k]: { ...f[k], ...patch } }));
    setError(null);
  };

  const dirty = JSON.stringify(form) !== JSON.stringify(formFrom(parking));

  const save = async () => {
    const result = validateRates(form);
    if (typeof result === "string") {
      setError(result);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const updated = await parkingsApi.updatePrice(parking.id, result);
      setForm(formFrom(updated));
      onSaved(updated);
      Alert.alert("Tarifas guardadas", "Se aplican a las reservas nuevas.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar la tarifa.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <SpotsCard parking={parking} onSaved={onSaved} />

      <Card style={{ padding: 16 }}>
        <Text style={c_.sectionLabel}>Tarifas</Text>
        <Text style={c_.hint}>En pesos. Los cambios aplican solo a las reservas que se creen desde ahora.</Text>

        <Text style={c_.fieldLabel}>Precio por hora</Text>
        <MoneyInput placeholder="1.000" value={form.pricePerHour} onChangeText={(v) => setForm((f) => ({ ...f, pricePerHour: v }))} maxDigits={7} />

        <Text style={[c_.hint, { marginTop: 14 }]}>Activá las tarifas que ofrecés y cargá sus datos.</Text>
        {TIERS.map((t) => {
          const v = form[t.key];
          return (
            <View key={t.key} style={c_.tier}>
              <Toggle label={t.label} value={v.on} onChange={(on) => setTier(t.key, { on })} />
              <View style={c_.tierRow}>
                {t.hasHours && (
                  <View style={c_.hoursCol}>
                    <Text style={[c_.hint, !v.on && c_.off]}>Horas (1 a 24)</Text>
                    <Input
                      placeholder={t.key === "halfDay" ? "12" : "24"}
                      value={v.hours}
                      onChangeText={(x) => setTier(t.key, { hours: x.replace(/\D/g, "").slice(0, 2) })}
                      keyboardType="numeric"
                      maxLength={2}
                      editable={v.on}
                    />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={[c_.hint, !v.on && c_.off]}>Precio</Text>
                  <MoneyInput placeholder={t.pricePlaceholder} value={v.price} onChangeText={(x) => setTier(t.key, { price: x })} maxDigits={8} editable={v.on} />
                </View>
              </View>
            </View>
          );
        })}

        <View style={c_.explain}>
          <Text style={c_.explainText}>{rateExplanation(form)}</Text>
        </View>
        {error && <Text style={c_.error}>{error}</Text>}
        <View style={{ marginTop: 14 }}>
          <Btn variant="primary" disabled={saving || !dirty} onPress={save}>
            {saving ? "Guardando…" : "Guardar tarifas"}
          </Btn>
        </View>
      </Card>

      <Card style={{ padding: 16, gap: 10 }}>
        <Text style={c_.sectionLabel}>Estado del estacionamiento</Text>
        {parking.status === "ACTIVE" && (
          <>
            <Text style={c_.hint}>Mientras esté suspendido no va a recibir reservas nuevas.</Text>
            <Btn variant="warning" size="sm" onPress={onSuspend}>Suspender</Btn>
          </>
        )}
        {parking.status === "SUSPENDED" && (
          <>
            <Text style={c_.hint}>Está suspendido: no recibe reservas nuevas.</Text>
            <Btn variant="primary" size="sm" disabled={busy} onPress={onReactivate}>Reactivar</Btn>
          </>
        )}
        <Text style={[c_.hint, { marginTop: 6 }]}>Eliminar borra el estacionamiento y todos sus datos.</Text>
        <Btn variant="danger" size="sm" onPress={onDelete}>Eliminar</Btn>
      </Card>
    </View>
  );
}

const c_ = themedStyles(() => StyleSheet.create({
  sectionLabel: { fontSize: 11, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 },
  hint: { fontSize: 11, color: colors.mutedForeground, marginTop: 2, marginBottom: 4 },
  error: { fontSize: 12, color: colors.red, marginTop: 8 },
  fieldLabel: { fontSize: 12, fontWeight: "700", color: colors.foreground, marginTop: 14, marginBottom: 4 },
  tierRow: { flexDirection: "row", gap: 10 },
  hoursCol: { width: 110 },
  tier: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  off: { opacity: 0.5 },
  explain: { marginTop: 14, padding: 10, borderRadius: 8, backgroundColor: alpha(colors.blue, 8), borderWidth: 1, borderColor: alpha(colors.blue, 20) },
  explainText: { fontSize: 11, lineHeight: 16, color: colors.foreground },
  summaryHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  pencil: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border },
  summaryPrice: { fontSize: 22, fontWeight: "800", color: colors.foreground, marginTop: 4, marginBottom: 4 },
  summaryTier: { fontSize: 13, color: colors.foreground, marginTop: 2 },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepBtn: { width: 44, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border },
  modalTitle: { fontSize: 16, fontWeight: "700", color: colors.foreground },
  modalActions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
}));
