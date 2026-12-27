import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import {
  Card,
  ListRow,
  Pagination,
  EmptyState,
  LoadingBlock,
  ErrorBlock,
} from "../components";
import { parkingsApi, FinanceTotals } from "../api/admin.parkings.api";
import { useAsync } from "../hooks/useAsync";
import { ExportReportModal } from "./reportExport";
import { colors, alpha, themedStyles } from "../theme";

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

export const money = (n: number) => `$ ${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;

export function currentMonth(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(month: string): string {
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

/**
 * Reportes → Ingresos: a month's income (KPIs vs the previous month, a
 * calendar of daily revenue and the completed reservations) over all the
 * caller's parkings, or one when `parkingId` is set.
 */
export function IncomeReport({ parkingId, showParking }: { parkingId?: string; showParking: boolean }) {
  const [month, setMonth] = useState(currentMonth());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [exporting, setExporting] = useState(false);

  const state = useAsync(() => parkingsApi.finance(month, parkingId), [parkingId, month]);

  useEffect(() => setPage(1), [month, pageSize, parkingId]);

  const isCurrent = month === currentMonth();

  const monthBar = (
    <>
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
    <Pressable onPress={() => setExporting(true)} style={f_.exportBtn} hitSlop={8} accessibilityLabel="Exportar reporte CSV">
      <Feather name="download" size={15} color={colors.primary} />
      <Text style={f_.exportText}>Exportar CSV</Text>
    </Pressable>
    <ExportReportModal visible={exporting} onClose={() => setExporting(false)} month={month} parkingId={parkingId} />
    </>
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

  return (
    <View style={{ gap: 12 }}>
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
                subtitle={`${showParking ? `${r.parking} · ` : ""}${r.vehicle} · ${r.endedAt ?? ""} · ${r.hours} h`}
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
    </View>
  );
}

const f_ = themedStyles(() => StyleSheet.create({
  sectionLabel: { fontSize: 11, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 },
  monthBar: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 16 },
  exportBtn: { alignSelf: "flex-end", flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: alpha(colors.primary, 30) },
  exportText: { fontSize: 12, fontWeight: "600", color: colors.primary },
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
}));
