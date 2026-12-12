import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Alert } from "react-native";
import { Card, Btn, Input, MoneyInput } from "../components";
import { parkingsApi, AdminParking, ParkingRates } from "../api/admin.parkings.api";
import { colors, alpha, themedStyles } from "../theme";

const money = (n: number) => `$ ${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;

// ─── Rates form ───────────────────────────────────────────────────────────
// Digits-only strings (MoneyInput hands them back that way).
type RateForm = {
  pricePerHour: string;
  halfDayHours: string;
  halfDayPrice: string;
  fullDayHours: string;
  fullDayPrice: string;
  weekPrice: string;
  monthPrice: string;
};

const txt = (n: number | null | undefined) => (n != null ? String(Math.round(n)) : "");

function formFrom(p: AdminParking): RateForm {
  return {
    pricePerHour: txt(p.pricePerHour),
    halfDayHours: String(Math.min(p.halfDayHours ?? 12, 24)),
    halfDayPrice: txt(p.halfDayPrice),
    fullDayHours: String(Math.min(p.fullDayHours ?? 24, 24)),
    fullDayPrice: txt(p.fullDayPrice),
    weekPrice: txt(p.weekPrice),
    monthPrice: txt(p.monthPrice),
  };
}

/** Whole number from 1 to 24, or null. */
function hoursOf(v: string): number | null {
  if (!/^\d{1,2}$/.test(v)) return null;
  const n = Number(v);
  return n >= 1 && n <= 24 ? n : null;
}

function validateRates(f: RateForm): ParkingRates | string {
  const pricePerHour = Number(f.pricePerHour);
  const halfDayPrice = Number(f.halfDayPrice);
  const fullDayPrice = Number(f.fullDayPrice);
  const halfDayHours = hoursOf(f.halfDayHours);
  const fullDayHours = hoursOf(f.fullDayHours);
  const weekPrice = f.weekPrice ? Number(f.weekPrice) : null;
  const monthPrice = f.monthPrice ? Number(f.monthPrice) : null;
  if (!(pricePerHour > 0)) return "Ingresá un precio por hora mayor a 0.";
  if (halfDayHours == null) return "Las horas de la media jornada tienen que ser un número entero de 1 a 24.";
  if (!(halfDayPrice > 0)) return "Ingresá el precio de la media jornada.";
  if (fullDayHours == null) return "Las horas de la jornada completa tienen que ser un número entero de 1 a 24.";
  if (fullDayHours <= halfDayHours) return "La jornada completa tiene que durar más horas que la media jornada.";
  if (!(fullDayPrice > 0)) return "Ingresá el precio de la jornada completa.";
  if (fullDayPrice < halfDayPrice) return "La jornada completa no puede costar menos que la media jornada.";
  if (weekPrice != null && !(weekPrice > 0)) return "El precio de la semana completa tiene que ser mayor a 0.";
  if (weekPrice != null && weekPrice < fullDayPrice) return "La semana completa no puede costar menos que la jornada completa.";
  if (monthPrice != null && !(monthPrice > 0)) return "El precio del mes completo tiene que ser mayor a 0.";
  if (monthPrice != null && weekPrice != null && monthPrice < weekPrice)
    return "El mes completo no puede costar menos que la semana completa.";
  return { pricePerHour, halfDayHours, halfDayPrice, fullDayHours, fullDayPrice, weekPrice, monthPrice };
}

/** What the driver will be charged, in words, for the values being edited. */
function rateExplanation(f: RateForm): string {
  const h = hoursOf(f.halfDayHours) ?? 12;
  const full = hoursOf(f.fullDayHours) ?? 24;
  const hp = f.halfDayPrice ? money(Number(f.halfDayPrice)) : "el precio de media jornada";
  const fp = f.fullDayPrice ? money(Number(f.fullDayPrice)) : "el precio de jornada completa";
  let out =
    `Hasta ${h} h se cobra por hora (cada hora empezada cuenta entera). ` +
    `De más de ${h} h hasta ${full} h se cobra media jornada: ${hp}. ` +
    `Más de ${full} h se cobra jornada completa: ${fp} por cada ${full} h, y las horas que sobran se cobran con estas mismas reglas.`;
  if (f.weekPrice) out += ` Desde 7 días se cobra la semana completa: ${money(Number(f.weekPrice))} por semana, más el resto con las reglas anteriores.`;
  if (f.monthPrice) out += ` Desde 30 días se cobra el mes completo: ${money(Number(f.monthPrice))} por mes, más el resto con las reglas anteriores.`;
  return out;
}

/**
 * "Configuración" tab of Mi cochera: the parking's rates, and suspending /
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
  onSaved: () => void;
  onSuspend: () => void;
  onReactivate: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  const [form, setForm] = useState<RateForm>(() => formFrom(parking));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // A reload of the parking (after saving) brings the stored values back.
  useEffect(() => setForm(formFrom(parking)), [parking]);

  const set = (k: keyof RateForm) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
  };
  const setHours = (k: "halfDayHours" | "fullDayHours") => (v: string) => set(k)(v.replace(/\D/g, "").slice(0, 2));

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
      await parkingsApi.updatePrice(parking.id, result);
      Alert.alert("Tarifas guardadas", "Se aplican a las reservas nuevas.");
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar la tarifa.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <Card style={{ padding: 16 }}>
        <Text style={c_.sectionLabel}>Tarifas</Text>
        <Text style={c_.hint}>En pesos. Los cambios aplican solo a las reservas que se creen desde ahora.</Text>

        <Text style={c_.fieldLabel}>Precio por hora</Text>
        <MoneyInput placeholder="1.000" value={form.pricePerHour} onChangeText={set("pricePerHour")} maxDigits={7} />

        <Text style={c_.fieldLabel}>Media jornada</Text>
        <View style={c_.tierRow}>
          <View style={c_.hoursCol}>
            <Text style={c_.hint}>Más de (horas, 1 a 24)</Text>
            <Input placeholder="12" value={form.halfDayHours} onChangeText={setHours("halfDayHours")} keyboardType="numeric" maxLength={2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={c_.hint}>Precio</Text>
            <MoneyInput placeholder="9.000" value={form.halfDayPrice} onChangeText={set("halfDayPrice")} maxDigits={8} />
          </View>
        </View>

        <Text style={c_.fieldLabel}>Jornada completa</Text>
        <View style={c_.tierRow}>
          <View style={c_.hoursCol}>
            <Text style={c_.hint}>Más de (horas, 1 a 24)</Text>
            <Input placeholder="24" value={form.fullDayHours} onChangeText={setHours("fullDayHours")} keyboardType="numeric" maxLength={2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={c_.hint}>Precio</Text>
            <MoneyInput placeholder="15.000" value={form.fullDayPrice} onChangeText={set("fullDayPrice")} maxDigits={8} />
          </View>
        </View>

        <Text style={c_.fieldLabel}>Semana completa</Text>
        <Text style={c_.hint}>Opcional. Vacío = no se ofrece.</Text>
        <MoneyInput placeholder="60.000" value={form.weekPrice} onChangeText={set("weekPrice")} maxDigits={8} />

        <Text style={c_.fieldLabel}>Mes completo</Text>
        <Text style={c_.hint}>Opcional. Vacío = no se ofrece.</Text>
        <MoneyInput placeholder="200.000" value={form.monthPrice} onChangeText={set("monthPrice")} maxDigits={9} />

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
  hoursCol: { width: 130 },
  explain: { marginTop: 14, padding: 10, borderRadius: 8, backgroundColor: alpha(colors.blue, 8), borderWidth: 1, borderColor: alpha(colors.blue, 20) },
  explainText: { fontSize: 11, lineHeight: 16, color: colors.foreground },
}));
