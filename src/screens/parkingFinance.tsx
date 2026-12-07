import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";
import { Feather } from "@expo/vector-icons";
import {
  Card,
  Btn,
  MoneyInput,
  ActionModal,
  ListRow,
  Pagination,
  EmptyState,
  LoadingBlock,
  ErrorBlock,
} from "../components";
import { parkingsApi, FinanceTotals, ParkingRates } from "../api/admin.parkings.api";
import { useAsync } from "../hooks/useAsync";
import { colors, alpha, themedStyles } from "../theme";

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

const money = (n: number) => `$ ${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;

function currentMonth(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

function Kpi({ label, value, cur, prev, format }: { label: string; value: string; cur: number; prev: number; format?: (n: number) => string }) {
  let trend: string | null = null;
  let up = true;
  if (prev > 0) {
    const pct = Math.round(((cur - prev) / prev) * 100);
    up = pct >= 0;
    trend = `${up ? "▲" : "▼"} ${Math.abs(pct)}% vs mes anterior`;
  }
  return (
    <View style={f_.kpi}>
      <Text style={f_.kpiLabel}>{label}</Text>
      <Text style={f_.kpiValue}>{value}</Text>
      <Text style={[f_.kpiTrend, trend ? { color: up ? colors.emerald : colors.red } : null]}>
        {trend ?? (format ? `Mes anterior: ${format(prev)}` : "Sin mes anterior")}
      </Text>
    </View>
  );
}

// ─── Rates form ───────────────────────────────────────────────────────────
// Digits-only strings, as MoneyInput hands them back.
type RateForm = { pricePerHour: string; halfDayHours: string; halfDayPrice: string; fullDayHours: string; fullDayPrice: string };
const EMPTY_FORM: RateForm = { pricePerHour: "", halfDayHours: "12", halfDayPrice: "", fullDayHours: "24", fullDayPrice: "" };

function validateRates(f: RateForm): ParkingRates | string {
  const pricePerHour = Number(f.pricePerHour);
  const halfDayPrice = Number(f.halfDayPrice);
  const fullDayPrice = Number(f.fullDayPrice);
  const halfDayHours = Number(f.halfDayHours);
  const fullDayHours = Number(f.fullDayHours);
  if (!(pricePerHour > 0)) return "Ingresá un precio por hora mayor a 0.";
  if (!(halfDayPrice > 0)) return "Ingresá el precio de la media jornada.";
  if (!(fullDayPrice > 0)) return "Ingresá el precio de la jornada completa.";
  if (!Number.isInteger(halfDayHours) || halfDayHours < 1) return "La media jornada tiene que ser de al menos 1 hora.";
  if (!Number.isInteger(fullDayHours) || fullDayHours <= halfDayHours)
    return "La jornada completa tiene que durar más horas que la media jornada.";
  if (fullDayHours > 720) return "La jornada completa no puede superar las 720 horas.";
  if (fullDayPrice < halfDayPrice) return "La jornada completa no puede costar menos que la media jornada.";
  return { pricePerHour, halfDayHours, halfDayPrice, fullDayHours, fullDayPrice };
}

/** What the driver will be charged, in words, for the values being edited. */
function rateExplanation(f: RateForm): string {
  const h = Number(f.halfDayHours) || 12;
  const full = Number(f.fullDayHours) || 24;
  const hp = f.halfDayPrice ? money(Number(f.halfDayPrice)) : "el precio de media jornada";
  const fp = f.fullDayPrice ? money(Number(f.fullDayPrice)) : "el precio de jornada completa";
  return (
    `Hasta ${h} h se cobra por hora (cada hora empezada cuenta entera). ` +
    `De más de ${h} h hasta ${full} h se cobra media jornada: ${hp}. ` +
    `Más de ${full} h se cobra jornada completa: ${fp} por cada ${full} h, y las horas que sobran se cobran con estas mismas reglas.`
  );
}

const WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"];

const short = (n: number) =>
  n >= 1000 ? `${Math.round(n / 100) / 10}k`.replace(".0k", "k") : String(Math.round(n));

function RevenueCalendar({ month, daily }: { month: string; daily: { day: number; revenue: number }[] }) {
  const [y, m] = month.split("-").map(Number);
  const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday-first
  const max = Math.max(1, ...daily.map((d) => d.revenue));
  const cells: ({ day: number; revenue: number } | null)[] = [...Array(offset).fill(null), ...daily];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: typeof cells[] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <View style={{ gap: 4 }}>
      <View style={f_.calRow}>
        {WEEKDAYS.map((w, i) => (
          <Text key={i} style={f_.calWeekday}>{w}</Text>
        ))}
      </View>
      {weeks.map((week, wi) => (
        <View key={wi} style={f_.calRow}>
          {week.map((c, ci) =>
            c ? (
              <View
                key={ci}
                style={[
                  f_.calCell,
                  c.revenue > 0
                    ? { backgroundColor: alpha(colors.emerald, 12 + Math.round((c.revenue / max) * 48)), borderColor: alpha(colors.emerald, 35) }
                    : null,
                ]}
              >
                <Text style={f_.calDay}>{c.day}</Text>
                <Text style={[f_.calAmount, c.revenue === 0 && { opacity: 0.35 }]} numberOfLines={1}>
                  {c.revenue > 0 ? short(c.revenue) : "–"}
                </Text>
              </View>
            ) : (
              <View key={ci} style={f_.calCellEmpty} />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

export function ParkingFinanceTab({ parkingId, onPriceChanged }: { parkingId: string; onPriceChanged?: () => void }) {
  const [month, setMonth] = useState(currentMonth());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [showPrice, setShowPrice] = useState(false);
  const [form, setForm] = useState<RateForm>(EMPTY_FORM);
  const [priceError, setPriceError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const state = useAsync(() => parkingsApi.finance(parkingId, month), [parkingId, month]);

  useEffect(() => setPage(1), [month, pageSize]);

  const isCurrent = month === currentMonth();

  const monthBar = (
    <View style={f_.monthBar}>
      <Pressable onPress={() => setMonth(shiftMonth(month, -1))} style={f_.monthBtn} hitSlop={8}>
        <Feather name="chevron-left" size={18} color={colors.foreground} />
      </Pressable>
      <Text style={f_.monthText}>{monthLabel(month)}</Text>
      <Pressable
        onPress={() => setMonth(shiftMonth(month, 1))}
        disabled={isCurrent}
        style={[f_.monthBtn, isCurrent && { opacity: 0.3 }]}
        hitSlop={8}
      >
        <Feather name="chevron-right" size={18} color={colors.foreground} />
      </Pressable>
    </View>
  );

  if (state.status === "loading")
    return (
      <View style={{ gap: 12 }}>
        {monthBar}
        <LoadingBlock />
      </View>
    );
  if (state.status === "error")
    return (
      <View style={{ gap: 12 }}>
        {monthBar}
        <ErrorBlock message={state.error} onRetry={state.reload} />
      </View>
    );

  const d = state.data;
  const t: FinanceTotals = d.totals;
  const p: FinanceTotals = d.previous;
  const paged = d.reservations.slice((page - 1) * pageSize, page * pageSize);

  const openPrice = () => {
    const txt = (n: number | null) => (n != null ? String(Math.round(n)) : "");
    setForm({
      pricePerHour: txt(d.pricePerHour),
      halfDayHours: String(d.halfDayHours ?? 12),
      halfDayPrice: txt(d.halfDayPrice),
      fullDayHours: String(d.fullDayHours ?? 24),
      fullDayPrice: txt(d.fullDayPrice),
    });
    setPriceError(null);
    setShowPrice(true);
  };

  const savePrice = async () => {
    const result = validateRates(form);
    if (typeof result === "string") {
      setPriceError(result);
      return;
    }
    setBusy(true);
    try {
      await parkingsApi.updatePrice(parkingId, result);
      setShowPrice(false);
      state.reload();
      onPriceChanged?.();
    } catch (e) {
      setPriceError(e instanceof Error ? e.message : "No se pudo guardar la tarifa.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <Card style={{ padding: 16 }}>
        <Text style={f_.sectionLabel}>Tarifa</Text>
        <View style={f_.priceRow}>
          <View style={{ flex: 1 }}>
            <Text style={f_.priceValue}>
              {d.pricePerHour != null ? `${money(d.pricePerHour)} / hora` : "Sin configurar"}
            </Text>
            {d.halfDayPrice != null && d.fullDayPrice != null ? (
              <>
                <Text style={f_.tierLine}>
                  Media jornada (más de {d.halfDayHours} h): <Text style={f_.tierPrice}>{money(d.halfDayPrice)}</Text>
                </Text>
                <Text style={f_.tierLine}>
                  Jornada completa (más de {d.fullDayHours} h): <Text style={f_.tierPrice}>{money(d.fullDayPrice)}</Text>
                </Text>
              </>
            ) : (
              <Text style={[f_.tierLine, { color: colors.amber }]}>
                Falta cargar media jornada y jornada completa.
              </Text>
            )}
            <Text style={f_.hint}>Los cambios aplican solo a reservas nuevas.</Text>
          </View>
          <Btn variant="secondary" size="sm" onPress={openPrice}>Editar</Btn>
        </View>
      </Card>

      {monthBar}

      <View style={f_.kpiGrid}>
        <Kpi label="Ingresos" value={money(t.revenue)} cur={t.revenue} prev={p.revenue} format={money} />
        <Kpi label="Reservas completadas" value={String(t.completed)} cur={t.completed} prev={p.completed} format={String} />
        <Kpi label="Ticket promedio" value={money(t.avgTicket)} cur={t.avgTicket} prev={p.avgTicket} format={money} />
        <Kpi label="Horas reservadas" value={`${t.hours} h`} cur={t.hours} prev={p.hours} format={(n) => `${n} h`} />
      </View>

      <Card style={{ padding: 16 }}>
        <Text style={f_.sectionLabel}>Calendario de ingresos</Text>
        {t.completed === 0 ? (
          <EmptyState icon="bar-chart-2" title="Sin ingresos este mes" message="Las reservas completadas del mes aparecen acá." />
        ) : (
          <RevenueCalendar month={d.month} daily={d.daily} />
        )}
      </Card>

      <Card>
        <View style={f_.listHeader}>
          <Text style={f_.sectionLabel}>Reservas completadas</Text>
        </View>
        {d.reservations.length === 0 ? (
          <EmptyState icon="inbox" title="Sin reservas completadas" />
        ) : (
          <>
            {paged.map((r) => (
              <ListRow
                key={r.id}
                title={`${r.id} · ${r.user}`}
                subtitle={`${r.vehicle} · ${r.endedAt ?? ""} · ${r.hours} h`}
                trailing={<Text style={f_.amount}>{money(r.amount)}</Text>}
              />
            ))}
            <Pagination
              page={page}
              pageSize={pageSize}
              total={d.reservations.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </>
        )}
      </Card>

      <ActionModal visible={showPrice} onClose={() => setShowPrice(false)}>
        <ScrollView style={{ maxHeight: 520 }} keyboardShouldPersistTaps="handled">
          <Text style={f_.modalTitle}>Tarifa</Text>
          <Text style={f_.hint}>En pesos. Solo afecta a las reservas que se creen desde ahora.</Text>

          <Text style={f_.fieldLabel}>Precio por hora</Text>
          <MoneyInput placeholder="1.000" value={form.pricePerHour} onChangeText={(v) => setForm({ ...form, pricePerHour: v })} maxDigits={7} />

          <Text style={f_.fieldLabel}>Media jornada</Text>
          <View style={f_.tierRow}>
            <View style={f_.hoursCol}>
              <Text style={f_.hint}>Más de (horas)</Text>
              <MoneyInput placeholder="12" value={form.halfDayHours} onChangeText={(v) => setForm({ ...form, halfDayHours: v })} maxDigits={3} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={f_.hint}>Precio</Text>
              <MoneyInput placeholder="9.000" value={form.halfDayPrice} onChangeText={(v) => setForm({ ...form, halfDayPrice: v })} maxDigits={8} />
            </View>
          </View>

          <Text style={f_.fieldLabel}>Jornada completa</Text>
          <View style={f_.tierRow}>
            <View style={f_.hoursCol}>
              <Text style={f_.hint}>Más de (horas)</Text>
              <MoneyInput placeholder="24" value={form.fullDayHours} onChangeText={(v) => setForm({ ...form, fullDayHours: v })} maxDigits={3} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={f_.hint}>Precio</Text>
              <MoneyInput placeholder="15.000" value={form.fullDayPrice} onChangeText={(v) => setForm({ ...form, fullDayPrice: v })} maxDigits={8} />
            </View>
          </View>

          <View style={f_.explain}>
            <Text style={f_.explainText}>{rateExplanation(form)}</Text>
          </View>
          {priceError && <Text style={f_.error}>{priceError}</Text>}
        </ScrollView>
        <View style={f_.modalActions}>
          <Btn variant="secondary" onPress={() => setShowPrice(false)}>Cancelar</Btn>
          <Btn variant="primary" disabled={busy} onPress={savePrice}>Guardar</Btn>
        </View>
      </ActionModal>
    </View>
  );
}

const f_ = themedStyles(() => StyleSheet.create({
  sectionLabel: { fontSize: 11, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 },
  hint: { fontSize: 11, color: colors.mutedForeground, marginTop: 2 },
  error: { fontSize: 11, color: colors.red, marginTop: 4 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  priceValue: { fontSize: 20, fontWeight: "700", color: colors.foreground },
  monthBar: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 16 },
  monthBtn: { padding: 6, borderRadius: 8 },
  monthText: { fontSize: 15, fontWeight: "600", color: colors.foreground, minWidth: 140, textAlign: "center" },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kpi: { flexGrow: 1, flexBasis: "47%", padding: 12, borderRadius: 8, borderWidth: 1, borderColor: alpha(colors.blue, 20), backgroundColor: alpha(colors.blue, 6) },
  kpiLabel: { fontSize: 11, color: colors.mutedForeground },
  kpiValue: { fontSize: 20, fontWeight: "700", color: colors.foreground, marginVertical: 2 },
  kpiTrend: { fontSize: 10, color: colors.mutedForeground },
  calRow: { flexDirection: "row", gap: 4 },
  calWeekday: { flex: 1, textAlign: "center", fontSize: 10, fontWeight: "700", color: colors.mutedForeground },
  calCell: { flex: 1, aspectRatio: 1, borderRadius: 6, borderWidth: 1, borderColor: colors.border, padding: 3, justifyContent: "space-between" },
  calCellEmpty: { flex: 1, aspectRatio: 1 },
  calDay: { fontSize: 9, color: colors.mutedForeground },
  calAmount: { fontSize: 10, fontWeight: "700", color: colors.foreground, textAlign: "center" },
  listHeader: { paddingHorizontal: 14, paddingTop: 14 },
  amount: { fontSize: 13, fontWeight: "600", color: colors.emerald },
  modalTitle: { fontSize: 14, fontWeight: "700", color: colors.foreground },
  fieldLabel: { fontSize: 12, fontWeight: "700", color: colors.foreground, marginTop: 14, marginBottom: 6 },
  tierRow: { flexDirection: "row", gap: 10 },
  hoursCol: { width: 110 },
  tierLine: { fontSize: 12, color: colors.mutedForeground, marginTop: 4 },
  tierPrice: { fontWeight: "700", color: colors.foreground },
  explain: { marginTop: 14, padding: 10, borderRadius: 8, backgroundColor: alpha(colors.blue, 8), borderWidth: 1, borderColor: alpha(colors.blue, 20) },
  explainText: { fontSize: 11, lineHeight: 16, color: colors.foreground },
  modalActions: { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 16 },
}));
