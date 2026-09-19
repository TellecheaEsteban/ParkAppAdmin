import { View, Text, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Screen, Card, Btn, DetailField, MonoId } from "../components";
import { useAuth } from "../auth/context";
import { initialsOf } from "../auth/principal";
import { ENV } from "../config/env";
import { colors, alpha } from "../theme";

export function ProfileScreen() {
  const { principal, signOut } = useAuth();

  return (
    <Screen>
      <View style={p_.header}>
        <View style={p_.avatar}>
          <Text style={p_.avatarText}>{initialsOf(principal.name)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={p_.name}>{principal.name}</Text>
          <Text style={p_.meta}>{principal.email}</Text>
          <View style={p_.rolePill}>
            <Text style={p_.rolePillText}>Admin</Text>
          </View>
        </View>
      </View>

      <Card style={{ padding: 16 }}>
        <Text style={p_.sectionLabel}>Cuenta</Text>
        <View style={p_.fieldsWrap}>
          <DetailField label="Nombre" value={principal.name} />
          <DetailField label="Email" value={principal.email} />
          <DetailField label="Alcance" value="Solo tus estacionamientos y sus datos" />
        </View>
        <View style={p_.idRow}>
          <Text style={p_.meta}>ID</Text>
          <MonoId value={principal.id} />
        </View>
      </Card>

      <Card style={{ padding: 16 }}>
        <Text style={p_.sectionLabel}>Sesión</Text>
        <View style={p_.infoRow}>
          <Feather name="shield" size={14} color={colors.mutedForeground} />
          <Text style={p_.meta}>
            Modo de autenticación: {ENV.authMode === "auth0" ? "Auth0" : "Desarrollo"}
          </Text>
        </View>
        <Btn variant="danger" size="sm" style={{ marginTop: 12 }} onPress={() => signOut()}>
          Cerrar sesión
        </Btn>
      </Card>
    </Screen>
  );
}

const p_ = StyleSheet.create({
  header: { flexDirection: "row", gap: 14, alignItems: "center", marginBottom: 16 },
  avatar: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: alpha(colors.primary, 20), alignItems: "center", justifyContent: "center",
  },
  avatarText: { fontSize: 20, fontWeight: "700", color: colors.primary },
  name: { fontSize: 18, fontWeight: "700", color: colors.foreground },
  meta: { fontSize: 12, color: colors.mutedForeground },
  rolePill: {
    alignSelf: "flex-start", marginTop: 6, paddingHorizontal: 8, paddingVertical: 2,
    borderRadius: 6, backgroundColor: alpha(colors.primary, 12),
  },
  rolePillText: { fontSize: 11, fontWeight: "600", color: colors.primary },

  sectionLabel: {
    fontSize: 11, fontWeight: "700", color: colors.mutedForeground,
    textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10,
  },
  fieldsWrap: { flexDirection: "row", flexWrap: "wrap" },
  idRow: {
    flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10,
    paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border,
  },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 8 },
});
