// Platform Admin design system — RN port of src/components/ui.tsx (Figma Make
// export). Same primitives, same variant/status mapping, adapted for touch:
// <Select> becomes a tappable field that opens a modal option list (no native
// <select> on RN), and <Table> becomes tappable row Cards (ListRow) since a
// scrollable data grid doesn't work on a phone-width screen.
import { type ReactNode, useState } from 'react'
import {
  View, Text, Pressable, TextInput, StyleSheet, Modal as RNModal,
  ScrollView, Switch, ActivityIndicator, RefreshControl,
} from 'react-native'
import type { StyleProp, ViewStyle } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { colors, alpha, MONO, themedStyles } from './theme'

// ---------------------------------------------------------------------------
// Badge — status pill. Variant mapping ported from ui.tsx's variantFromStatus.
// ---------------------------------------------------------------------------
type BadgeVariant = 'active' | 'pending' | 'suspended' | 'blocked' | 'completed' | 'cancelled' | 'rejected' | 'not_honored' | 'no_show' | 'open' | 'in_progress' | 'resolved' | 'closed' | 'paid' | 'waived' | 'disputed' | 'draft' | 'default'

// A function, not a constant: `colors` must be read at render time to follow the theme.
const badgeColor = (v: BadgeVariant): string => ({
  active: colors.emerald, completed: colors.emerald, paid: colors.emerald, resolved: colors.emerald,
  pending: colors.amber, open: colors.amber,
  in_progress: colors.blue,
  draft: colors.slate, default: colors.slate,
  suspended: colors.red, blocked: colors.red, not_honored: colors.red, rejected: colors.red,
  no_show: colors.orange, disputed: colors.orange,
  cancelled: colors.slate, closed: colors.slate,
  waived: colors.purple,
})[v]

const badgeLabels: Record<string, string> = {
  ACTIVE: 'Activo', PENDING_APPROVAL: 'Pend. Aprobación', SUSPENDED: 'Suspendido',
  BLOCKED: 'Bloqueado', COMPLETED: 'Completada', CANCELLED: 'Cancelada',
  REJECTED: 'Rechazada', CONFIRMED: 'Confirmada',
  NOT_HONORED: 'No honrada', NO_SHOW: 'No-show', OPEN: 'Abierta',
  IN_PROGRESS: 'En curso', RESOLVED: 'Resuelta', CLOSED: 'Cerrada',
  PAID: 'Pagada', WAIVED: 'Perdonada', DISPUTED: 'Disputada',
  DRAFT: 'Borrador', PENDING: 'Pendiente', ACTIVE_NOW: 'Activa ahora',
  WAITING_USER: 'Esp. usuario', WAITING_PARKING: 'Esp. parking',
  USER_NO_SHOW: 'No-show usuario', USER_LATE_CANCELLATION: 'Cancel. tardía',
  PARKING_RESERVATION_NOT_HONORED: 'No honrada parking', MANUAL_ADJUSTMENT: 'Ajuste manual',
  HIGH: 'Alta', MEDIUM: 'Media', LOW: 'Baja',
}

function variantFromStatus(status: string): BadgeVariant {
  const map: Record<string, BadgeVariant> = {
    ACTIVE: 'active', ACTIVE_NOW: 'active', COMPLETED: 'completed', PAID: 'paid',
    RESOLVED: 'resolved', PENDING: 'pending', PENDING_APPROVAL: 'pending',
    OPEN: 'open', IN_PROGRESS: 'in_progress', WAITING_USER: 'in_progress',
    WAITING_PARKING: 'in_progress', DRAFT: 'draft', SUSPENDED: 'suspended',
    BLOCKED: 'blocked', NOT_HONORED: 'not_honored', NO_SHOW: 'no_show',
    CANCELLED: 'cancelled', REJECTED: 'rejected', CLOSED: 'closed', WAIVED: 'waived', DISPUTED: 'disputed',
    CONFIRMED: 'in_progress',
    HIGH: 'suspended', MEDIUM: 'pending', LOW: 'active',
  }
  return map[status] ?? 'default'
}

export function Badge({ status, label }: { status: string; label?: string }) {
  const variant = variantFromStatus(status)
  const c = badgeColor(variant)
  const display = label ?? badgeLabels[status] ?? status
  return (
    <View style={[s.badge, { backgroundColor: alpha(c, 15), borderColor: alpha(c, 30) }]}>
      <Text style={[s.badgeText, { color: c }]}>{display}</Text>
    </View>
  )
}

// ---------------------------------------------------------------------------
// Layout primitives
// ---------------------------------------------------------------------------
export function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[s.card, style]}>{children}</View>
}

export function Screen({ children, scrollEnabled = true, refreshing, onRefresh }: {
  children: ReactNode; scrollEnabled?: boolean
  /** Pull-to-refresh: pass both. */
  refreshing?: boolean; onRefresh?: () => void
}) {
  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={s.screenContent}
      showsVerticalScrollIndicator={false}
      scrollEnabled={scrollEnabled}
      refreshControl={onRefresh ? (
        <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} progressBackgroundColor={colors.card} />
      ) : undefined}
    >
      {children}
    </ScrollView>
  )
}

export function SectionHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <View style={s.sectionHeader}>
      <View style={{ flex: 1 }}>
        <Text style={s.h1}>{title}</Text>
        {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
      </View>
      {actions}
    </View>
  )
}

export function MonoId({ value }: { value: string }) {
  return <Text style={s.monoId}>{value}</Text>
}

// ---------------------------------------------------------------------------
// Button
// ---------------------------------------------------------------------------
type BtnVariant = 'primary' | 'secondary' | 'danger' | 'warning' | 'ghost'
export function Btn({ children, variant = 'primary', size = 'md', onPress, disabled, style }: {
  children: ReactNode; variant?: BtnVariant; size?: 'sm' | 'md'
  onPress?: () => void; disabled?: boolean; style?: object
}) {
  const variants: Record<BtnVariant, { bg: string; border: string; text: string }> = {
    primary: { bg: colors.primary, border: colors.primary, text: colors.primaryForeground },
    secondary: { bg: 'transparent', border: colors.border, text: colors.foreground },
    danger: { bg: alpha(colors.red, 10), border: alpha(colors.red, 25), text: colors.red },
    warning: { bg: alpha(colors.amber, 12), border: alpha(colors.amber, 30), text: colors.amber },
    ghost: { bg: 'transparent', border: 'transparent', text: colors.mutedForeground },
  }
  const v = variants[variant]
  const pad = size === 'sm' ? { paddingHorizontal: 12, paddingVertical: 7 } : { paddingHorizontal: 16, paddingVertical: 10 }
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={[s.btn, pad, { backgroundColor: v.bg, borderColor: v.border, opacity: disabled ? 0.4 : 1 }, style]}
    >
      <Text style={[s.btnText, { color: v.text, fontSize: size === 'sm' ? 12 : 13 }]}>{children}</Text>
    </Pressable>
  )
}

// ---------------------------------------------------------------------------
// Input / Select
// ---------------------------------------------------------------------------
export function Input({ placeholder, value, onChangeText, style, keyboardType, autoCapitalize, maxLength, secureTextEntry, editable = true }: {
  placeholder?: string; value?: string; onChangeText?: (v: string) => void; style?: object
  keyboardType?: 'default' | 'numeric'
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters'
  maxLength?: number
  secureTextEntry?: boolean
  /** false = greyed out, can't be typed in. */
  editable?: boolean
}) {
  const [reveal, setReveal] = useState(false)

  const field = (
    <TextInput
      placeholder={placeholder} value={value} onChangeText={onChangeText}
      placeholderTextColor={colors.mutedForeground} keyboardType={keyboardType}
      autoCapitalize={autoCapitalize} maxLength={maxLength}
      secureTextEntry={secureTextEntry && !reveal}
      editable={editable}
      style={secureTextEntry ? [s.inputText, { flex: 1 }] : [s.input, style, !editable && s.inputDisabled]}
    />
  )

  if (!secureTextEntry) return field

  return (
    <View style={[s.input, s.inputRow, style]}>
      {field}
      <Pressable onPress={() => setReveal(r => !r)} hitSlop={10} style={{ paddingLeft: 8 }}>
        <Feather name={reveal ? 'eye-off' : 'eye'} size={16} color={colors.mutedForeground} />
      </Pressable>
    </View>
  )
}

/** "2000" -> "2.000" (es-AR thousands separator). */
export function formatThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/**
 * Money field (whole pesos). `value` / `onChangeText` carry the raw digits
 * ("2000"); only the field shows the separators ("2.000").
 */
export function MoneyInput({ placeholder, value = '', onChangeText, style, maxDigits = 9, editable }: {
  placeholder?: string; value?: string; onChangeText?: (digits: string) => void; style?: object
  maxDigits?: number
  editable?: boolean
}) {
  return (
    <Input
      placeholder={placeholder}
      value={formatThousands(value)}
      onChangeText={t => onChangeText?.(t.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, maxDigits))}
      keyboardType="numeric"
      style={style}
      editable={editable}
    />
  )
}

export function Select({ value, onChange, options, placeholder }: {
  value: string; onChange: (v: string) => void
  options: { value: string; label: string }[]; placeholder?: string
}) {
  const [open, setOpen] = useState(false)
  const current = options.find(o => o.value === value)
  return (
    <>
      <Pressable style={s.select} onPress={() => setOpen(true)}>
        <Text style={s.selectText} numberOfLines={1}>{current?.label ?? placeholder ?? 'Seleccionar'}</Text>
        <Feather name="chevron-down" size={14} color={colors.mutedForeground} />
      </Pressable>
      <RNModal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.modalBackdrop} onPress={() => setOpen(false)}>
          <Pressable style={s.optionSheet} onPress={e => e.stopPropagation()}>
            <ScrollView>
              {options.map(o => (
                <Pressable key={o.value} style={s.optionRow} onPress={() => { onChange(o.value); setOpen(false) }}>
                  <Text style={[s.optionText, o.value === value && { color: colors.primary, fontWeight: '600' }]}>{o.label}</Text>
                  {o.value === value && <Feather name="check" size={14} color={colors.primary} />}
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </RNModal>
    </>
  )
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------
export function Tabs({ tabs, active, onChange }: { tabs: string[]; active: string; onChange: (t: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.tabsRow}>
      {tabs.map(tab => {
        const isActive = active === tab
        return (
          <Pressable key={tab} onPress={() => onChange(tab)} style={[s.tab, isActive && s.tabActive]}>
            <Text style={[s.tabText, isActive && s.tabTextActive]}>{tab}</Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

// ---------------------------------------------------------------------------
// Stat card
// ---------------------------------------------------------------------------
type StatColor = 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'teal'
export function StatCard({ label, value, sub, trend, color = 'blue', style }: {
  label: string; value: string | number; sub?: string; trend?: number; color?: StatColor; style?: object
}) {
  const colorMap: Record<StatColor, string> = {
    blue: colors.blue, green: colors.emerald, amber: colors.amber,
    red: colors.red, purple: colors.purple, teal: colors.accent,
  }
  return (
    <Card style={[{ padding: 16, flexGrow: 1, flexBasis: '47%' }, style]}>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={[s.statValue, { color: colorMap[color] }]}>{value}</Text>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        {sub ? <Text style={s.statSub}>{sub}</Text> : null}
        {trend !== undefined && (
          <Text style={[s.statSub, { color: trend >= 0 ? colors.emerald : colors.red }]}>
            {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}% vs mes ant.
          </Text>
        )}
      </View>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// AlertBanner
// ---------------------------------------------------------------------------
export function AlertBanner({ type, title, message }: { type: 'error' | 'warning' | 'info'; title: string; message: string }) {
  const c = type === 'error' ? colors.red : type === 'warning' ? colors.amber : colors.blue
  return (
    <View style={[s.alertBanner, { backgroundColor: alpha(c, 8), borderColor: alpha(c, 25) }]}>
      <Text style={[s.alertTitle, { color: c }]}>{title}</Text>
      <Text style={[s.alertMsg, { color: c }]}>{message}</Text>
    </View>
  )
}

// ---------------------------------------------------------------------------
// EmptyState
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// FieldLabel — a form field's label with an optional "?" tooltip. Tapping the
// icon expands a small info box inline (no absolute-positioned popover, so it
// behaves correctly inside a scrolling modal).
// ---------------------------------------------------------------------------
export function FieldLabel({ label, required, tooltip, style }: {
  label: string; required?: boolean; tooltip?: string; style?: StyleProp<ViewStyle>
}) {
  const [open, setOpen] = useState(false)
  return (
    <View style={style}>
      <View style={s.fieldLabelRow}>
        <Text style={s.fieldLabelText}>{label}{required ? ' *' : ''}</Text>
        {tooltip ? (
          <Pressable onPress={() => setOpen(o => !o)} hitSlop={8}>
            <Feather name="help-circle" size={14} color={open ? colors.primary : colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>
      {open && tooltip ? (
        <View style={s.tooltipBox}>
          <Text style={s.tooltipText}>{tooltip}</Text>
        </View>
      ) : null}
    </View>
  )
}

export function EmptyState({ icon = 'inbox', title, message, action }: { icon?: keyof typeof Feather.glyphMap; title: string; message?: string; action?: ReactNode }) {
  return (
    <View style={s.emptyState}>
      <Feather name={icon} size={28} color={colors.mutedForeground} />
      <Text style={s.emptyTitle}>{title}</Text>
      {message ? <Text style={s.emptyMsg}>{message}</Text> : null}
      {action ? <View style={{ marginTop: 8 }}>{action}</View> : null}
    </View>
  )
}

// ---------------------------------------------------------------------------
// ListRow — table-row replacement: tappable Card with title/subtitle/trailing.
// ---------------------------------------------------------------------------
export function ListRow({ title, subtitle, trailing, onPress }: {
  title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode; onPress?: () => void
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.listRow, pressed && { backgroundColor: colors.muted }]}>
      <View style={{ flex: 1, gap: 3 }}>
        {typeof title === 'string' ? <Text style={s.listRowTitle} numberOfLines={1}>{title}</Text> : title}
        {typeof subtitle === 'string' ? <Text style={s.listRowSubtitle} numberOfLines={1}>{subtitle}</Text> : subtitle}
      </View>
      {trailing}
      {onPress && <Feather name="chevron-right" size={16} color={colors.mutedForeground} />}
    </Pressable>
  )
}

// ---------------------------------------------------------------------------
// Pagination — page-size select + prev/next, for lists too long to show in
// full. Purely a controller: the caller owns `page`/`pageSize` state and
// slices its own data; this never fetches or knows about the dataset shape.
// ---------------------------------------------------------------------------
export function Pagination({
  page, pageSize, total, onPageChange, onPageSizeChange, pageSizeOptions = [25, 50, 100],
}: {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  pageSizeOptions?: number[]
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <View style={s.paginationRow}>
      <Text style={s.paginationText}>
        {from}–{to} de {total}
      </Text>
      <View style={s.paginationControls}>
        <Select
          value={String(pageSize)}
          onChange={(v) => onPageSizeChange(Number(v))}
          options={pageSizeOptions.map(n => ({ value: String(n), label: `${n} / pág.` }))}
        />
        <Pressable
          disabled={page <= 1}
          onPress={() => onPageChange(page - 1)}
          style={[s.pageBtn, page <= 1 && s.pageBtnDisabled]}
        >
          <Feather name="chevron-left" size={16} color={page <= 1 ? colors.mutedForeground : colors.foreground} />
        </Pressable>
        <Text style={s.paginationText}>{page} / {totalPages}</Text>
        <Pressable
          disabled={page >= totalPages}
          onPress={() => onPageChange(page + 1)}
          style={[s.pageBtn, page >= totalPages && s.pageBtnDisabled]}
        >
          <Feather name="chevron-right" size={16} color={page >= totalPages ? colors.mutedForeground : colors.foreground} />
        </Pressable>
      </View>
    </View>
  )
}

// ---------------------------------------------------------------------------
// DetailField — label/value pair used throughout detail screens' "grid".
// ---------------------------------------------------------------------------
export function DetailField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <View style={{ width: '50%', marginBottom: 12, paddingRight: 8 }}>
      <Text style={s.fieldLabel}>{label}</Text>
      {typeof value === 'string' || typeof value === 'number'
        ? <Text style={s.fieldValue}>{String(value)}</Text>
        : value}
    </View>
  )
}

// ---------------------------------------------------------------------------
// Toggle — RN Switch wrapper matching the web ToggleLeft/ToggleRight row.
// ---------------------------------------------------------------------------
export function Toggle({ label, sub, value, onChange }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={s.toggleRow}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={s.toggleLabel}>{label}</Text>
        {sub ? <Text style={s.toggleSub}>{sub}</Text> : null}
      </View>
      <Switch
        value={value} onValueChange={onChange}
        trackColor={{ false: colors.border, true: alpha(colors.emerald, 50) }}
        thumbColor={value ? colors.emerald : colors.mutedForeground}
      />
    </View>
  )
}

// ---------------------------------------------------------------------------
// Modal wrapper — centered card over a dim backdrop, for confirm/action flows.
// ---------------------------------------------------------------------------
export function ActionModal({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <RNModal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.modalBackdrop}>
        {/* Dismiss layer sits *behind* the card as a sibling, not a parent, so it
            never steals scroll/drag gestures from a ScrollView inside the card. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={s.modalCard}>{children}</View>
      </View>
    </RNModal>
  )
}

// ---------------------------------------------------------------------------
// Simple bar chart — View-based (no native SVG dep needed). Covers every
// trend visual used across Dashboard/Reports (recharts Area/Bar/Line in the
// web version all reduce to "compare N values" at this scale).
// ---------------------------------------------------------------------------
export function MiniBarChart({ data, height = 120, color = colors.primary, formatValue }: {
  data: { label: string; value: number }[]; height?: number; color?: string; formatValue?: (v: number) => string
}) {
  const max = Math.max(...data.map(d => d.value), 1)
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: height + 32 }}>
      {data.map((d, i) => (
        <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
          <Text style={s.chartValue}>{formatValue ? formatValue(d.value) : d.value.toLocaleString()}</Text>
          <View style={{ width: '100%', height, justifyContent: 'flex-end' }}>
            <View style={{ height: Math.max((d.value / max) * height, 3), backgroundColor: color, borderRadius: 3 }} />
          </View>
          <Text style={s.chartLabel}>{d.label}</Text>
        </View>
      ))}
    </View>
  )
}

// ---------------------------------------------------------------------------
// Progress bar — used for occupancy/score/funnel-style visuals.
// ---------------------------------------------------------------------------
export function ProgressBar({ pct, color = colors.blue }: { pct: number; color?: string }) {
  return (
    <View style={s.progressTrack}>
      <View style={[s.progressFill, { width: `${Math.min(100, Math.max(0, pct))}%`, backgroundColor: color }]} />
    </View>
  )
}

export function LoadingBlock() {
  return (
    <View style={{ padding: 48, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  )
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={{ padding: 32, alignItems: 'center', gap: 12 }}>
      <Feather name="alert-circle" size={24} color={colors.red} />
      <Text style={{ fontSize: 13, color: colors.red, textAlign: 'center' }}>{message}</Text>
      {onRetry && <Btn variant="secondary" onPress={onRetry}>Reintentar</Btn>}
    </View>
  )
}

const s = themedStyles(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  // Bottom room so the floating QR button (App.tsx) never covers the last row.
  screenContent: { padding: 16, paddingBottom: 88 },
  inputDisabled: { backgroundColor: colors.muted, color: colors.mutedForeground, opacity: 0.5 },

  badge: { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  badgeText: { fontSize: 11, fontWeight: '700' },

  // Shapes follow lugo-web: rounded-2xl surfaces, rounded-xl controls, 44px+ touch targets.
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 16 },

  sectionHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16, gap: 12 },
  h1: { fontSize: 24, fontWeight: '800', color: colors.foreground, letterSpacing: -0.3 },
  subtitle: { fontSize: 14, color: colors.mutedForeground, marginTop: 2 },

  monoId: { fontFamily: MONO, fontSize: 12, color: colors.mutedForeground },

  btn: { borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  btnText: { fontWeight: '700' },

  input: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12,
    paddingHorizontal: 14, minHeight: 48, fontSize: 15, color: colors.foreground,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center' },
  inputText: { fontSize: 15, color: colors.foreground, minHeight: 48 },

  select: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12,
    paddingHorizontal: 14, minHeight: 48, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', gap: 8, minWidth: 140,
  },
  selectText: { fontSize: 14, color: colors.foreground, flexShrink: 1 },

  modalBackdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', alignItems: 'center', padding: 20 },
  optionSheet: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 10, maxHeight: 360, width: '100%', maxWidth: 400 },
  optionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  optionText: { fontSize: 14, color: colors.foreground },

  tabsRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: 16 },
  tab: { paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: colors.primary },
  tabText: { fontSize: 13, fontWeight: '500', color: colors.mutedForeground },
  tabTextActive: { color: colors.primary },

  statLabel: { fontSize: 11, fontWeight: '600', color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  statValue: { fontSize: 22, fontWeight: '700', marginBottom: 4 },
  statSub: { fontSize: 11, color: colors.mutedForeground },

  alertBanner: { padding: 14, borderRadius: 8, borderWidth: 1, marginBottom: 12, gap: 4 },
  alertTitle: { fontSize: 13, fontWeight: '700' },
  alertMsg: { fontSize: 12, opacity: 0.85 },

  fieldLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  fieldLabelText: { fontSize: 11, color: colors.mutedForeground },
  tooltipBox: {
    backgroundColor: alpha(colors.primary, 8), borderWidth: 1, borderColor: alpha(colors.primary, 22),
    borderRadius: 8, padding: 10, marginBottom: 8,
  },
  tooltipText: { fontSize: 11, color: colors.foreground, lineHeight: 16 },

  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48, gap: 8 },
  emptyTitle: { fontSize: 14, fontWeight: '600', color: colors.foreground },
  emptyMsg: { fontSize: 12, color: colors.mutedForeground, textAlign: 'center', paddingHorizontal: 24 },

  listRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 13,
    borderBottomWidth: 1, borderBottomColor: alpha(colors.border, 60),
  },
  listRowTitle: { fontSize: 14, fontWeight: '600', color: colors.foreground },
  listRowSubtitle: { fontSize: 12, color: colors.mutedForeground },

  paginationRow: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    gap: 10, paddingHorizontal: 14, paddingVertical: 12,
    borderTopWidth: 1, borderTopColor: colors.border,
  },
  paginationControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  paginationText: { fontSize: 12, color: colors.mutedForeground },
  pageBtn: {
    width: 30, height: 30, borderRadius: 6, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  pageBtnDisabled: { opacity: 0.4 },

  fieldLabel: { fontSize: 11, color: colors.mutedForeground, marginBottom: 2 },
  fieldValue: { fontSize: 14, color: colors.foreground },

  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  toggleLabel: { fontSize: 14, color: colors.foreground },
  toggleSub: { fontSize: 11, color: colors.mutedForeground, marginTop: 2 },

  modalCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 20, width: '100%', maxWidth: 420 },

  chartValue: { fontSize: 10, color: colors.mutedForeground, fontFamily: MONO },
  chartLabel: { fontSize: 10, color: colors.mutedForeground },

  progressTrack: { height: 5, backgroundColor: colors.border, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
}))
