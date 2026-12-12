import { useEffect, useRef, useState } from 'react'
import { View, Text, StyleSheet, Linking, useWindowDimensions } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { Screen, SectionHeader, Card, Btn, Input, LoadingBlock, DetailField } from '../components'
import { reservationsApi, type ScanResponse } from '../api/admin.reservations.api'
import { formatWindow } from './reservations'
import { useNav } from '../nav'
import { colors, alpha, themedStyles } from '../theme'

type CameraModule = typeof import('expo-camera')

// Loaded on demand: a build made before expo-camera was added would otherwise
// crash at startup. Without it the code can still be typed by hand.
function loadCamera(): CameraModule | null {
  try {
    return require('expo-camera') as CameraModule
  } catch {
    return null
  }
}

/** The driver's QR ("PARKAPP:RES:12") or a typed code ("12", "#12") → "12"; null if it's something else. */
function reservationCode(raw: string): string | null {
  return /^(?:PARKAPP:RES:)?\s*#?\s*(\d{1,12})$/i.exec(raw.trim())?.[1] ?? null
}

const RESULT_TEXT: Record<ScanResponse['result'], { title: string; message: string; done: boolean }> = {
  CHECKED_IN: { title: '¡Ingreso confirmado!', message: 'La reserva quedó confirmada y la entrada registrada.', done: true },
  CONFIRMED: { title: '¡Reserva confirmada!', message: 'Todavía falta para su horario: volvé a escanear el código cuando llegue el vehículo.', done: true },
  ALREADY_CHECKED_IN: { title: 'El ingreso ya estaba registrado', message: 'No hacía falta volver a escanearlo.', done: false },
  ALREADY_CONFIRMED: { title: 'La reserva ya estaba confirmada', message: 'El ingreso se puede registrar desde una hora antes de su horario.', done: false },
}

type Phase =
  | { kind: 'scanning' }
  | { kind: 'sending' }
  | { kind: 'error'; message: string }
  | { kind: 'result'; data: ScanResponse }

export function ScanScreen() {
  const { navigate } = useNav()
  const [camera] = useState(loadCamera)
  const [manual, setManual] = useState(camera === null)
  const [code, setCode] = useState('')
  const [phase, setPhase] = useState<Phase>({ kind: 'scanning' })
  // The camera reports the same QR many times per second: only the first counts.
  const locked = useRef(false)

  const restart = () => {
    locked.current = false
    setCode('')
    setPhase({ kind: 'scanning' })
  }

  const submit = async (raw: string) => {
    if (locked.current) return
    locked.current = true
    const parsed = reservationCode(raw)
    if (!parsed) {
      locked.current = false
      setPhase({
        kind: 'error',
        message: manual ? 'Ingresá solo el número de la reserva, por ejemplo 125.' : 'Ese QR no es de una reserva de ParkApp.',
      })
      return
    }
    setPhase({ kind: 'sending' })
    try {
      setPhase({ kind: 'result', data: await reservationsApi.scan(parsed) })
    } catch (e) {
      setPhase({ kind: 'error', message: e instanceof Error ? e.message : 'No se pudo confirmar la reserva.' })
    } finally {
      locked.current = false
    }
  }

  if (phase.kind === 'result') {
    const { result, reservation: r } = phase.data
    const text = RESULT_TEXT[result]
    const tint = text.done ? colors.emerald : colors.amber
    return (
      <Screen>
        <View style={sc.center}>
          <View style={[sc.resultIcon, { backgroundColor: alpha(tint, 15) }]}>
            <Feather name={text.done ? 'check' : 'info'} size={44} color={tint} />
          </View>
          <Text style={sc.title}>{text.title}</Text>
          <Text style={sc.message}>{text.message}</Text>
        </View>
        <Card style={{ padding: 16, marginVertical: 16 }}>
          <View style={sc.fields}>
            <DetailField label="Reserva" value={r.id} />
            <DetailField label="Patente" value={r.vehicle} />
            <DetailField label="Conductor" value={r.user} />
            <DetailField label="Estacionamiento" value={r.parking} />
            <DetailField label="Horario" value={formatWindow(r.entradaPrevista, r.salidaPrevista)} />
            {r.entradaReal ? <DetailField label="Entrada real" value={r.entradaReal.split(' ')[1]} /> : null}
          </View>
        </Card>
        <View style={{ gap: 10 }}>
          <Btn onPress={restart}>{manual ? 'Ingresar otro código' : 'Escanear otro'}</Btn>
          <Btn variant="secondary" onPress={() => navigate('reservation-detail', { id: r.id })}>Ver reserva</Btn>
        </View>
      </Screen>
    )
  }

  const sending = phase.kind === 'sending'
  const error = phase.kind === 'error' ? phase.message : null

  if (manual) {
    return (
      <Screen>
        <SectionHeader title="Ingresar código" subtitle="Es el número de reserva que el conductor ve debajo de su QR" />
        <Card style={{ padding: 16, gap: 12 }}>
          <Input
            placeholder="Ej.: 125"
            value={code}
            onChangeText={(v) => { setCode(v.replace(/\D/g, '')); if (error) setPhase({ kind: 'scanning' }) }}
            keyboardType="numeric"
            maxLength={12}
            editable={!sending}
          />
          {error && <Text style={sc.error}>{error}</Text>}
          <Btn disabled={sending || !code} onPress={() => submit(code)}>{sending ? 'Confirmando…' : 'Confirmar reserva'}</Btn>
        </Card>
        {camera ? (
          <Btn variant="secondary" style={{ marginTop: 12 }} disabled={sending} onPress={() => { restart(); setManual(false) }}>
            Escanear QR con la cámara
          </Btn>
        ) : (
          <Text style={[sc.message, { marginTop: 12 }]}>Para usar la cámara hay que instalar la última versión de la app.</Text>
        )}
      </Screen>
    )
  }

  return (
    <Screen>
      <SectionHeader title="Escanear reserva" subtitle="Apuntá al QR que muestra el conductor" />
      {error ? (
        <Card style={{ padding: 24 }}>
          <View style={sc.center}>
            <View style={[sc.resultIcon, { backgroundColor: alpha(colors.red, 15) }]}>
              <Feather name="x" size={44} color={colors.red} />
            </View>
            <Text style={sc.title}>No se pudo confirmar</Text>
            <Text style={sc.message}>{error}</Text>
            <Btn onPress={restart}>Escanear de nuevo</Btn>
          </View>
        </Card>
      ) : sending ? (
        <LoadingBlock />
      ) : (
        camera && <QrCamera camera={camera} onCode={submit} />
      )}
      <Btn variant="secondary" style={{ marginTop: 16 }} disabled={sending} onPress={() => { restart(); setManual(true) }}>
        Ingresar código manualmente
      </Btn>
    </Screen>
  )
}

/** Camera preview that reports the QR codes it sees, asking for permission first. */
function QrCamera({ camera, onCode }: { camera: CameraModule; onCode: (data: string) => void }) {
  const { width, height } = useWindowDimensions()
  const [permission, requestPermission] = camera.useCameraPermissions()
  const [failed, setFailed] = useState(false)

  // First time: the system dialog opens by itself.
  const shouldAsk = permission?.status === 'undetermined'
  useEffect(() => {
    if (shouldAsk) requestPermission().catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldAsk])

  if (!permission) return <LoadingBlock />
  if (!permission.granted) {
    return (
      <Card style={{ padding: 24 }}>
        <View style={sc.center}>
          <Feather name="camera-off" size={36} color={colors.mutedForeground} />
          <Text style={sc.message}>Necesitamos la cámara para escanear el QR de la reserva.</Text>
          <Btn onPress={() => { permission.canAskAgain ? requestPermission().catch(() => {}) : Linking.openSettings() }}>
            {permission.canAskAgain ? 'Permitir cámara' : 'Abrir ajustes'}
          </Btn>
        </View>
      </Card>
    )
  }
  if (failed) {
    return <Text style={[sc.message, { paddingVertical: 40 }]}>No se pudo abrir la cámara. Ingresá el código manualmente.</Text>
  }

  const { CameraView } = camera
  const side = Math.min(width - 32, height * 0.55)
  return (
    <View style={[sc.cameraWrap, { width: side, height: side }]}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => onCode(data)}
        onMountError={() => setFailed(true)}
      />
      <View pointerEvents="none" style={sc.frame} />
    </View>
  )
}

const sc = themedStyles(() => StyleSheet.create({
  center: { alignItems: 'center', gap: 12 },
  resultIcon: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  title: { fontSize: 20, fontWeight: '700', color: colors.foreground, textAlign: 'center' },
  message: { fontSize: 13, lineHeight: 19, color: colors.mutedForeground, textAlign: 'center' },
  error: { fontSize: 12, color: colors.red },
  fields: { flexDirection: 'row', flexWrap: 'wrap' },
  cameraWrap: { alignSelf: 'center', borderRadius: 20, overflow: 'hidden', backgroundColor: '#000000' },
  frame: { position: 'absolute', top: '15%', left: '15%', right: '15%', bottom: '15%', borderWidth: 3, borderRadius: 18, borderColor: colors.primary },
}))
