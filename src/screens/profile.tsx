// Cuenta: who's signed in, appearance (Automático / Claro / Oscuro), the team
// (Empleados, owners only), notifications and sign out.
import { View, Text, StyleSheet, Pressable } from "react-native";
import Constants from "expo-constants";
import { Feather } from "@expo/vector-icons";
import { Screen, Card, Btn } from "../components";
import { useAuth } from "../auth/context";
import { initialsOf } from "../auth/principal";
import { useNav } from "../nav";
import { colors, alpha, themedStyles, useTheme, type ThemeMode } from "../theme";
import { usePushPermission } from "../hooks/useRegisterPushToken";

const PUSH_STATUS_LABEL: Record<string, string> = {
  granted: "Activadas",
  denied: "Desactivadas",
  unsupported: "No disponibles en este dispositivo",
  unknown: "Verificando…",
};

const THEME_OPTIONS: { mode: ThemeMode; label: string; icon: keyof typeof Feather.glyphMap }[] = [
  { mode: "system", label: "Automático", icon: "smartphone" },
  { mode: "light", label: "Claro", icon: "sun" },
  { mode: "dark", label: "Oscuro", icon: "moon" },
];

function ThemePicker() {
  const { mode, setMode } = useTheme();
  return (
    <View style={p_.segment} accessibilityRole="radiogroup">
      {THEME_OPTIONS.map(o => {
        const on = o.mode === mode;
        return (
          <Pressable
            key={o.mode}
            onPress={() => setMode(o.mode)}
            style={[p_.segmentItem, on && p_.segmentItemActive]}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
          >
            <Feather name={o.icon} size={16} color={on ? colors.primaryForeground : colors.mutedForeground} />
            <Text style={[p_.segmentText, on && p_.segmentTextActive]} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Row({ icon, label, value, onPress }: {
  icon: keyof typeof Feather.glyphMap; label: string; value?: string; onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [p_.row, pressed && { backgroundColor: colors.muted }]}>
      <View style={p_.rowIcon}><Feather name={icon} size={16} color={colors.primary} /></View>
      <Text style={p_.rowLabel}>{label}</Text>
      {value ? <Text style={p_.rowValue} numberOfLines={1}>{value}</Text> : null}
      {onPress ? <Feather name="chevron-right" size={16} color={colors.mutedForeground} /> : null}
    </Pressable>
  );
}

export function ProfileScreen() {
  const { principal, signOut } = useAuth();
  const { navigate } = useNav();
  const { status: pushStatus, retry: retryPush } = usePushPermission();
  const isOwner = principal.kind === "admin";
  const canRetryPush = pushStatus !== "granted" && pushStatus !== "unsupported";

  return (
    <Screen>
      <View style={p_.header}>
        <View style={p_.avatar}>
          <Text style={p_.avatarText}>{initialsOf(principal.name)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={p_.name} numberOfLines={1}>{principal.name}</Text>
          <Text style={p_.meta} numberOfLines={1}>{principal.email}</Text>
          <View style={p_.rolePill}>
            <Text style={p_.rolePillText}>{isOwner ? "Dueño" : "Empleado"}</Text>
          </View>
        </View>
      </View>

      <Text style={p_.sectionLabel}>Apariencia</Text>
      <ThemePicker />
      <Text style={p_.hint}>"Automático" usa el modo de tu celular.</Text>

      {isOwner && (
        <>
          <Text style={p_.sectionLabel}>Equipo</Text>
          <Card style={p_.group}>
            <Row icon="users" label="Empleados" onPress={() => navigate("users")} />
          </Card>
        </>
      )}

      <Text style={p_.sectionLabel}>Notificaciones</Text>
      <Card style={p_.group}>
        <Row
          icon={pushStatus === "granted" ? "bell" : "bell-off"}
          label="Avisos de reservas"
          value={PUSH_STATUS_LABEL[pushStatus]}
          onPress={canRetryPush ? retryPush : undefined}
        />
      </Card>

      <Btn variant="danger" style={{ marginTop: 24 }} onPress={() => signOut()}>
        Cerrar sesión
      </Btn>
      <Text style={p_.version}>Lugo para cocheras · v{Constants.expoConfig?.version ?? "1.0.0"}</Text>
    </Screen>
  );
}

const p_ = themedStyles(() => StyleSheet.create({
  header: { flexDirection: "row", gap: 14, alignItems: "center", marginBottom: 8 },
  avatar: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: alpha(colors.primary, 18), alignItems: "center", justifyContent: "center",
  },
  avatarText: { fontSize: 20, fontWeight: "700", color: colors.primary },
  name: { fontSize: 18, fontWeight: "700", color: colors.foreground },
  meta: { fontSize: 13, color: colors.mutedForeground },
  rolePill: {
    alignSelf: "flex-start", marginTop: 6, paddingHorizontal: 10, paddingVertical: 3,
    borderRadius: 999, backgroundColor: alpha(colors.primary, 12),
  },
  rolePillText: { fontSize: 11, fontWeight: "700", color: colors.primary },

  sectionLabel: {
    fontSize: 12, fontWeight: "700", color: colors.mutedForeground,
    textTransform: "uppercase", letterSpacing: 0.6, marginTop: 24, marginBottom: 8,
  },
  hint: { fontSize: 12, color: colors.mutedForeground, marginTop: 8 },

  segment: {
    flexDirection: "row", gap: 4, padding: 4, borderRadius: 14,
    backgroundColor: colors.muted, borderWidth: 1, borderColor: colors.border,
  },
  segmentItem: {
    flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, borderRadius: 10, paddingHorizontal: 6,
  },
  segmentItemActive: { backgroundColor: colors.primary },
  segmentText: { fontSize: 13, fontWeight: "600", color: colors.mutedForeground, flexShrink: 1 },
  segmentTextActive: { color: colors.primaryForeground },

  group: { borderRadius: 16, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: 14 },
  rowIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: alpha(colors.primary, 12), alignItems: "center", justifyContent: "center" },
  rowLabel: { flex: 1, fontSize: 15, color: colors.foreground },
  rowValue: { fontSize: 13, color: colors.mutedForeground, maxWidth: "45%" },

  version: { fontSize: 11, color: colors.mutedForeground, textAlign: "center", marginTop: 16 },
}));
