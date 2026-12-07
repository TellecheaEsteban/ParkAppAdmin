import { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView, Switch } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Card, Btn, Toggle, ActionModal } from "../components";
import { parkingsApi, DayHours, OpeningHours } from "../api/admin.parkings.api";
import { colors, alpha, MONO, themedStyles } from "../theme";

// ─── Rules (same as Manager src/common/opening-hours.ts) ────────────────────
// days[0] = domingo … days[6] = sábado (JS getDay order). Shown Monday first.

const DAY_NAMES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const toMinutes = (hhmm: string) => {
  if (hhmm === "24:00") return 1440;
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

const pad = (n: number) => String(n).padStart(2, "0");

/** Every half hour of the day; closing times also get "24:00". */
const HALF_HOURS = Array.from({ length: 48 }, (_, i) => `${pad(Math.floor(i / 2))}:${i % 2 ? "30" : "00"}`);
const OPEN_TIMES = HALF_HOURS;
const CLOSE_TIMES = [...HALF_HOURS.slice(1), "24:00"];

/** What a new parking starts with: lunes a sábado de 8 a 20, domingo cerrado. */
export const DEFAULT_OPENING_HOURS: OpeningHours = {
  is24h: false,
  days: [null, ...Array.from({ length: 6 }, () => ({ open: "08:00", close: "20:00" }))],
};

export function validateOpeningHours(h: OpeningHours): string | null {
  if (h.is24h) return null;
  if (h.days.every((d) => d === null)) return "Marcá al menos un día abierto, o 24 horas.";
  for (let i = 0; i < 7; i++) {
    const d = h.days[i];
    if (d && d.open === d.close) {
      return `El ${DAY_NAMES[i].toLowerCase()} abre y cierra a la misma hora. Si abre todo el día, usá 00:00 a 24:00.`;
    }
  }
  return null;
}

/** "08:00 a 20:00", "20:00 a 02:00 (del día siguiente)", "Cerrado", "24 horas". */
export function describeDay(h: OpeningHours, weekday: number): string {
  if (h.is24h) return "24 horas";
  const d = h.days[weekday];
  if (!d) return "Cerrado";
  if (d.open === "00:00" && d.close === "24:00") return "Todo el día";
  const overnight = toMinutes(d.close) <= toMinutes(d.open);
  return `${d.open} a ${d.close}${overnight ? " (del día siguiente)" : ""}`;
}

// ─── Editor ─────────────────────────────────────────────────────────────────

type Editing = { day: number; which: "open" | "close" } | null;

/** Inline row of half-hour chips; scrolls the selected one into view. */
function TimeChips({ options, value, onPick }: { options: string[]; value: string; onPick: (v: string) => void }) {
  const ref = useRef<ScrollView>(null);
  const CHIP = 64 + 6; // width + gap
  useEffect(() => {
    const i = Math.max(0, options.indexOf(value));
    const t = setTimeout(() => ref.current?.scrollTo({ x: Math.max(0, (i - 2) * CHIP), animated: false }), 0);
    return () => clearTimeout(t);
  }, [options, value]);
  return (
    <ScrollView
      ref={ref}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={h_.chipsContent}
      style={h_.chipsScroll}
    >
      {options.map((t) => {
        const on = t === value;
        return (
          <Pressable
            key={t}
            onPress={() => onPick(t)}
            style={[h_.chip, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}
          >
            <Text style={[h_.chipText, on && { color: colors.primaryForeground }]}>{t}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/**
 * Days and opening hours: "24 horas", or per day open/closed with its
 * opening and closing time (half-hour steps). A close earlier than the open
 * means it closes after midnight.
 */
export function OpeningHoursEditor({ value, onChange }: { value: OpeningHours; onChange: (h: OpeningHours) => void }) {
  const [editing, setEditing] = useState<Editing>(null);

  const setDay = (day: number, d: DayHours | null) => {
    const days = [...value.days];
    days[day] = d;
    onChange({ ...value, days });
  };

  const firstOpen = DISPLAY_ORDER.map((i) => value.days[i]).find((d) => d != null) ?? null;
  const copyToAll = () => {
    if (!firstOpen) return;
    onChange({ ...value, days: value.days.map((d) => (d ? { ...firstOpen } : null)) });
    setEditing(null);
  };

  return (
    <View>
      <Toggle
        label="Abierto las 24 horas"
        sub="Todos los días, a cualquier hora."
        value={value.is24h}
        onChange={(is24h) => {
          onChange({ ...value, is24h });
          setEditing(null);
        }}
      />

      {!value.is24h && (
        <View style={{ gap: 6 }}>
          {DISPLAY_ORDER.map((i) => {
            const d = value.days[i];
            const overnight = d != null && toMinutes(d.close) <= toMinutes(d.open);
            return (
              <View key={i} style={[h_.dayRow, !d && { opacity: 0.75 }]}>
                <View style={h_.dayHead}>
                  <Text style={h_.dayName}>{DAY_NAMES[i]}</Text>
                  {d ? (
                    <View style={h_.timesRow}>
                      {(["open", "close"] as const).map((which) => {
                        const active = editing?.day === i && editing.which === which;
                        return (
                          <Pressable
                            key={which}
                            onPress={() => setEditing(active ? null : { day: i, which })}
                            style={[h_.timeBtn, active && { borderColor: colors.primary, backgroundColor: alpha(colors.primary, 10) }]}
                          >
                            <Text style={h_.timeHint}>{which === "open" ? "Abre" : "Cierra"}</Text>
                            <Text style={h_.timeValue}>{d[which]}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : (
                    <Text style={h_.closedText}>Cerrado</Text>
                  )}
                  <Switch
                    value={d != null}
                    onValueChange={(on) => {
                      setDay(i, on ? { ...(firstOpen ?? { open: "08:00", close: "20:00" }) } : null);
                      if (!on && editing?.day === i) setEditing(null);
                    }}
                    trackColor={{ false: colors.border, true: alpha(colors.emerald, 50) }}
                    thumbColor={d ? colors.emerald : colors.mutedForeground}
                  />
                </View>
                {overnight && <Text style={h_.note}>Cierra después de la medianoche, el día siguiente.</Text>}
                {d && editing?.day === i && (
                  <TimeChips
                    options={editing.which === "open" ? OPEN_TIMES : CLOSE_TIMES}
                    value={d[editing.which]}
                    onPick={(t) => setDay(i, { ...d, [editing.which]: t })}
                  />
                )}
              </View>
            );
          })}
          {firstOpen && (
            <Pressable onPress={copyToAll} style={h_.copyBtn} hitSlop={6}>
              <Feather name="copy" size={13} color={colors.primary} />
              <Text style={h_.copyText}>
                Usar {firstOpen.open} a {firstOpen.close} en todos los días abiertos
              </Text>
            </Pressable>
          )}
        </View>
      )}
      <Text style={h_.hint}>
        Los conductores solo pueden reservar una entrada y una salida dentro de este horario.
      </Text>
    </View>
  );
}

/** Week summary, Monday first. */
export function OpeningHoursSummary({ value }: { value: OpeningHours }) {
  if (value.is24h) {
    return (
      <View style={h_.summaryRow}>
        <Feather name="clock" size={14} color={colors.emerald} />
        <Text style={h_.summaryValue}>Abierto las 24 horas, todos los días</Text>
      </View>
    );
  }
  return (
    <View style={{ gap: 4 }}>
      {DISPLAY_ORDER.map((i) => (
        <View key={i} style={h_.summaryRow}>
          <Text style={h_.summaryDay}>{DAY_NAMES[i]}</Text>
          <Text style={[h_.summaryValue, !value.days[i] && { color: colors.mutedForeground }]}>{describeDay(value, i)}</Text>
        </View>
      ))}
    </View>
  );
}

// ─── Parking detail tab ─────────────────────────────────────────────────────

export function ParkingHoursTab({
  parkingId,
  openingHours,
  onSaved,
}: {
  parkingId: string;
  openingHours: OpeningHours | null;
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<OpeningHours>(openingHours ?? DEFAULT_OPENING_HOURS);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const open = () => {
    setForm(openingHours ?? DEFAULT_OPENING_HOURS);
    setError(null);
    setEditing(true);
  };

  const save = async () => {
    const problem = validateOpeningHours(form);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    try {
      await parkingsApi.updateHours(parkingId, form);
      setEditing(false);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar el horario.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <Card style={{ padding: 16 }}>
        <View style={h_.cardHead}>
          <Text style={h_.sectionLabel}>Días y horarios de apertura</Text>
          <Btn variant={openingHours ? "secondary" : "primary"} size="sm" onPress={open}>
            {openingHours ? "Editar" : "Cargar horarios"}
          </Btn>
        </View>
        {openingHours ? (
          <OpeningHoursSummary value={openingHours} />
        ) : (
          <Text style={[h_.hint, { color: colors.amber }]}>
            Todavía no cargaste los horarios. Hasta que lo hagas, los conductores pueden reservar a cualquier hora.
          </Text>
        )}
        <Text style={[h_.hint, { marginTop: 10 }]}>
          Los cambios aplican a las reservas nuevas; las que ya están hechas se mantienen.
        </Text>
      </Card>

      <ActionModal visible={editing} onClose={() => setEditing(false)}>
        <Text style={h_.modalTitle}>Días y horarios</Text>
        <ScrollView style={{ maxHeight: 480 }} keyboardShouldPersistTaps="handled">
          <OpeningHoursEditor value={form} onChange={setForm} />
          {error && <Text style={h_.error}>{error}</Text>}
        </ScrollView>
        <View style={h_.modalActions}>
          <Btn variant="secondary" onPress={() => setEditing(false)}>Cancelar</Btn>
          <Btn variant="primary" disabled={busy} onPress={save}>{busy ? "Guardando…" : "Guardar"}</Btn>
        </View>
      </ActionModal>
    </View>
  );
}

const h_ = themedStyles(() => StyleSheet.create({
  sectionLabel: { fontSize: 11, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5 },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10, gap: 8 },
  hint: { fontSize: 11, color: colors.mutedForeground, marginTop: 8 },
  error: { fontSize: 11, color: colors.red, marginTop: 8 },
  note: { fontSize: 10, color: colors.amber, marginTop: 4 },
  dayRow: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  dayHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  dayName: { width: 74, fontSize: 13, fontWeight: "700", color: colors.foreground },
  timesRow: { flex: 1, flexDirection: "row", gap: 6 },
  timeBtn: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingVertical: 4, alignItems: "center" },
  timeHint: { fontSize: 9, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase" },
  timeValue: { fontSize: 15, fontWeight: "700", color: colors.foreground, fontFamily: MONO },
  closedText: { flex: 1, fontSize: 13, color: colors.mutedForeground },
  chipsScroll: { marginTop: 8, flexGrow: 0 },
  chipsContent: { gap: 6, paddingBottom: 2 },
  chip: { width: 64, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: colors.border, alignItems: "center" },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.foreground, fontFamily: MONO },
  copyBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 6 },
  copyText: { fontSize: 12, fontWeight: "600", color: colors.primary },
  summaryRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  summaryDay: { width: 90, fontSize: 13, color: colors.mutedForeground },
  summaryValue: { fontSize: 13, fontWeight: "600", color: colors.foreground },
  modalTitle: { fontSize: 14, fontWeight: "700", color: colors.foreground, marginBottom: 6 },
  modalActions: { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 16 },
}));
