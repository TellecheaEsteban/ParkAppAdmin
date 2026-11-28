import { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Screen, Card, Btn, Input, ErrorBlock } from "../components";
import { useAuthOptional } from "../auth/context";
import { authApi } from "../api/admin.auth.api";
import { ENV } from "../config/env";
import { initialsOf, type Principal } from "../auth/principal";
import { colors, alpha } from "../theme";

export function LoginScreen() {
  const { signIn, error } = useAuthOptional();
  const [email, setEmail] = useState(ENV.devAdminEmail);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [admins, setAdmins] = useState<Principal[]>([]);

  const isAuth0 = ENV.authMode === "auth0";

  useEffect(() => {
    if (isAuth0) return;
    authApi.devAdmins().then(setAdmins).catch(() => setAdmins([]));
  }, [isAuth0]);

  const submit = async (value: string, pass?: string) => {
    setBusy(true);
    try {
      await signIn({ email: value, password: pass });
    } catch {
      /* error surfaced via context */
    } finally {
      setBusy(false);
    }
  };

  const auth0SignIn = async (signup: boolean) => {
    setBusy(true);
    try {
      await signIn({ signup });
    } catch {
      /* error surfaced via context */
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={s.brandRow}>
        <View style={s.brandIcon}>
          <MaterialCommunityIcons name="parking" size={20} color="#fff" />
        </View>
        <View>
          <Text style={s.brandTitle}>Platform</Text>
          <Text style={s.brandSub}>ADMIN</Text>
        </View>
      </View>

      {error ? <ErrorBlock message={error} /> : null}

      {isAuth0 ? (
        <Card style={{ padding: 16, gap: 12 }}>
          <Text style={s.lead}>Iniciá sesión para continuar</Text>
          <Btn variant="primary" disabled={busy} onPress={() => auth0SignIn(false)}>
            Iniciar sesión
          </Btn>
          <Btn variant="secondary" disabled={busy} onPress={() => auth0SignIn(true)}>
            Crear cuenta
          </Btn>
          <Text style={s.hint}>
            Si sos empleado de un estacionamiento, creá tu cuenta con el mismo email que te registró el dueño.
          </Text>
        </Card>
      ) : (
        <>
          <Card style={{ padding: 16, gap: 10 }}>
            <Text style={s.lead}>Ingresá con tu email</Text>
            <Input
              placeholder="tu@email.com"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
            />
            <Input
              placeholder="Contraseña (empleados)"
              value={password}
              onChangeText={setPassword}
              autoCapitalize="none"
              secureTextEntry
            />
            <Btn variant="primary" disabled={busy || !email.trim()} onPress={() => submit(email.trim(), password || undefined)}>
              Entrar
            </Btn>
            <Text style={s.hint}>Los admins entran solo con el email. Los empleados necesitan su contraseña.</Text>
          </Card>

          {admins.length > 0 && (
            <Card style={{ padding: 16, marginTop: 12 }}>
              <Text style={s.sectionLabel}>Accesos rápidos</Text>
              <ScrollView style={{ maxHeight: 320 }}>
                {admins.map((a) => (
                  <Pressable
                    key={a.id}
                    disabled={busy}
                    onPress={() => submit(a.email)}
                    style={s.adminRow}
                  >
                    <View style={s.avatar}>
                      <Text style={s.avatarText}>{initialsOf(a.name)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.adminName}>{a.name}</Text>
                      <Text style={s.adminMeta}>{a.email} · solo sus parkings</Text>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  brandRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 20, marginTop: 8 },
  brandIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  brandTitle: { fontSize: 18, fontWeight: "700", color: colors.foreground },
  brandSub: { fontSize: 11, color: colors.mutedForeground, letterSpacing: 2 },
  lead: { fontSize: 13, color: colors.foreground },
  hint: { fontSize: 11, color: colors.mutedForeground },
  sectionLabel: { fontSize: 11, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 },
  adminRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: alpha(colors.primary, 20), alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 11, fontWeight: "700", color: colors.primary },
  adminName: { fontSize: 13, fontWeight: "600", color: colors.foreground },
  adminMeta: { fontSize: 11, color: colors.mutedForeground },
});
