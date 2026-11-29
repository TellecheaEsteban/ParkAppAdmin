import { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { LugoLogo } from "../brand/LugoLogo";
import { Screen, Card, Btn, Input, ErrorBlock, ActionModal } from "../components";
import { useAuthOptional } from "../auth/context";
import { authApi } from "../api/admin.auth.api";
import { ENV } from "../config/env";
import { initialsOf, type Principal } from "../auth/principal";
import { colors, alpha, themedStyles } from "../theme";

export function LoginScreen() {
  const { signIn, error, resetPassword } = useAuthOptional();
  const [resetOpen, setResetOpen] = useState(false);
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
        <LugoLogo height={44} />
        <Text style={s.brandSub}>PARA COCHERAS</Text>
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
          {resetPassword ? (
            <Btn variant="ghost" size="sm" disabled={busy} onPress={() => setResetOpen(true)}>
              ¿Olvidaste tu contraseña?
            </Btn>
          ) : null}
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

      {resetPassword ? (
        <ResetPasswordModal visible={resetOpen} onClose={() => setResetOpen(false)} onSubmit={resetPassword} />
      ) : null}
    </Screen>
  );
}

function ResetPasswordModal({ visible, onClose, onSubmit }: {
  visible: boolean;
  onClose: () => void;
  onSubmit: (email: string) => Promise<void>;
}) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = /^\S+@\S+\.\S+$/.test(email.trim());

  const close = () => {
    onClose();
    // Reset after the fade-out so the content doesn't jump while closing.
    setTimeout(() => { setSent(false); setError(null); setBusy(false); }, 250);
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await onSubmit(email.trim());
      setSent(true);
    } catch {
      setError("No pudimos enviar el email. Revisá tu conexión e intentá de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ActionModal visible={visible} onClose={close}>
      <View style={{ padding: 16, gap: 12 }}>
        <Text style={s.modalTitle}>Recuperar contraseña</Text>
        {sent ? (
          <>
            <Text style={s.lead}>
              Si existe una cuenta con {email.trim()}, te enviamos un email con un enlace para crear una contraseña nueva.
            </Text>
            <Text style={s.hint}>Revisá también la carpeta de spam. Después volvé y tocá "Iniciar sesión".</Text>
            <Btn variant="primary" onPress={close}>Listo</Btn>
          </>
        ) : (
          <>
            <Text style={s.lead}>Ingresá el email de tu cuenta y te enviamos un enlace para restablecerla.</Text>
            <Input placeholder="tu@email.com" value={email} onChangeText={setEmail} autoCapitalize="none" />
            {error ? <Text style={s.errorText}>{error}</Text> : null}
            <Btn variant="primary" disabled={busy || !valid} onPress={submit}>
              {busy ? "Enviando…" : "Enviar enlace"}
            </Btn>
            <Btn variant="ghost" disabled={busy} onPress={close}>Cancelar</Btn>
          </>
        )}
      </View>
    </ActionModal>
  );
}

const s = themedStyles(() => StyleSheet.create({
  brandRow: { alignItems: "center", gap: 8, marginBottom: 28, marginTop: 32 },
  brandSub: { fontSize: 11, fontWeight: "700", color: colors.mutedForeground, letterSpacing: 2 },
  lead: { fontSize: 13, color: colors.foreground },
  hint: { fontSize: 11, color: colors.mutedForeground },
  modalTitle: { fontSize: 16, fontWeight: "600", color: colors.foreground },
  errorText: { fontSize: 12, color: colors.red },
  sectionLabel: { fontSize: 11, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 },
  adminRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: alpha(colors.primary, 20), alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 11, fontWeight: "700", color: colors.primary },
  adminName: { fontSize: 13, fontWeight: "600", color: colors.foreground },
  adminMeta: { fontSize: 11, color: colors.mutedForeground },
}));
