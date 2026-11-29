// Map abstraction for picking a parking's location. Screens only ever import
// ParkingLocationPicker from here — never MapLibre directly. Same structure as
// ParkApp/src/maps/ParkingMap.tsx: an outer gate component that renders a
// distinct state for "not configured", and an inner MapLibreView that owns the
// map plus its loading / error / tiles-loading states.
//
// Interaction: tap the map to drop / move the pin. MapLibre v11 <Marker> has no
// drag support, so tap-to-place is the model.
import { useEffect, useRef, useState } from "react"
import { Pressable, Text, View, StyleSheet } from "react-native"
import {
  Map,
  Camera,
  Marker,
  type CameraRef,
  type StyleSpecification,
} from "@maplibre/maplibre-react-native"
import { Feather } from "@expo/vector-icons"
import { LoadingBlock, ErrorBlock } from "../components"
import { colors, alpha, themedStyles, getActiveScheme } from "../theme"
import { MAP_CONFIG, buildMapStyleUrl, fetchThemedMapStyle } from "../config/mapConfig"
import { LocationPinMarker } from "./components/LocationPinMarker"
import { UserLocationMarker } from "./components/UserLocationMarker"
import { useUserLocation, type Coords } from "../location/useUserLocation"

export function ParkingLocationPicker({
  value,
  onChange,
  style,
  onInteractionChange,
}: {
  value: Coords | null
  onChange: (c: Coords) => void
  style?: object
  /** true while the user is panning/zooming the map — the caller should pause
   *  any parent ScrollView so the gesture moves the map, not the form. */
  onInteractionChange?: (busy: boolean) => void
}) {
  const styleUrl = buildMapStyleUrl(getActiveScheme())

  // Not configured (no MapTiler key) is a distinct, immediate state — never
  // attempt to mount <Map> without a style URL.
  if (!styleUrl) {
    return (
      <View style={[s.container, { backgroundColor: colors.card }, style]}>
        <ErrorBlock message="Falta configurar EXPO_PUBLIC_MAPTILER_API_KEY para mostrar el mapa." />
      </View>
    )
  }

  return (
    <MapLibreView
      value={value}
      onChange={onChange}
      styleUrl={styleUrl}
      style={style}
      onInteractionChange={onInteractionChange}
    />
  )
}

/**
 * Read-only map centred on a saved parking location, with the pin drawn on it.
 * A non-interactive `<Map>` (all gestures off) + a full-bleed `<Pressable>` on
 * top: the tap always opens the picker, the map never eats the touch and never
 * fights the parent ScrollView. `androidView="texture"` so it composites inside
 * the ScrollView instead of punching through (the default "surface" bleeds).
 */
export function ParkingLocationPreview({
  value,
  height,
  onPress,
}: {
  value: Coords
  height: number
  onPress: () => void
}) {
  const styleUrl = buildMapStyleUrl(getActiveScheme())
  const [spec, setSpec] = useState<StyleSpecification | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!styleUrl) return
    let cancelled = false
    setSpec(null)
    setFailed(false)
    fetchThemedMapStyle(styleUrl, getActiveScheme())
      .then((s) => !cancelled && setSpec(s))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [styleUrl])

  // Not configured or the style failed to load — degrade to a plain button.
  if (!styleUrl || failed) {
    return (
      <Pressable onPress={onPress} style={[s.previewFallback, { height }]}>
        <Feather name="map-pin" size={16} color={colors.primary} />
        <Text style={s.previewFallbackText}>Ver / cambiar ubicación</Text>
        <Feather name="chevron-right" size={16} color={colors.mutedForeground} style={{ marginLeft: "auto" }} />
      </Pressable>
    )
  }

  return (
    <View style={[s.previewWrap, { height }]}>
      {spec && (
        <Map
          style={s.flex1}
          mapStyle={spec}
          androidView="texture"
          dragPan={false}
          touchZoom={false}
          touchRotate={false}
          touchPitch={false}
          doubleTapZoom={false}
          doubleTapHoldZoom={false}
          logo={false}
          attribution={false}
          compass={false}
          scaleBar={false}
          onDidFailLoadingMap={() => setFailed(true)}
        >
          <Camera center={[value.longitude, value.latitude]} zoom={15} />
          <Marker id="parking-location-preview" lngLat={[value.longitude, value.latitude]} anchor="bottom">
            <LocationPinMarker />
          </Marker>
        </Map>
      )}
      {!spec && (
        <View style={s.overlay}>
          <LoadingBlock />
        </View>
      )}
      <View style={s.previewTag} pointerEvents="none">
        <Feather name="edit-2" size={12} color="#fff" />
        <Text style={s.previewTagText}>Cambiar ubicación</Text>
      </View>
      <Pressable onPress={onPress} style={StyleSheet.absoluteFill} accessibilityLabel="Cambiar ubicación" />
    </View>
  )
}

function MapLibreView({
  value,
  onChange,
  styleUrl,
  style,
  onInteractionChange,
}: {
  value: Coords | null
  onChange: (c: Coords) => void
  styleUrl: string
  style?: object
  onInteractionChange?: (busy: boolean) => void
}) {
  const { coords: userLocation, status: locStatus } = useUserLocation()
  const cameraRef = useRef<CameraRef>(null)
  const [mapStyleSpec, setMapStyleSpec] = useState<StyleSpecification | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const [mapError, setMapError] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)
  const hasCentered = useRef(false)
  // Editing an existing location: never let a late GPS fix yank the camera off
  // the pin the user is adjusting (same intent as ParkingMap's `focusCoords`).
  const editing = useRef(value != null)

  useEffect(() => {
    let cancelled = false
    setMapStyleSpec(null)
    setMapReady(false)
    fetchThemedMapStyle(styleUrl, getActiveScheme())
      .then((spec) => {
        if (!cancelled) setMapStyleSpec(spec)
      })
      .catch((e) => {
        if (!cancelled) setMapError(e instanceof Error ? e.message : "unknown")
      })
    return () => {
      cancelled = true
    }
  }, [styleUrl, retryKey])

  const initialCenter = value ?? (locStatus === "granted" ? userLocation : null) ?? MAP_CONFIG.defaultCenter

  // Re-center once when a real GPS fix first arrives, and only for a brand-new
  // pick (no `value` yet). Never again after that — don't fight the user while
  // they pan/zoom — and never at all while editing an existing location.
  useEffect(() => {
    if (editing.current) return
    if (locStatus !== "granted") return
    if (!hasCentered.current) {
      hasCentered.current = true
      return
    }
    cameraRef.current?.easeTo({
      center: [userLocation.longitude, userLocation.latitude],
      zoom: MAP_CONFIG.nearbyZoom,
      duration: 500,
    })
  }, [userLocation.latitude, userLocation.longitude, locStatus])

  const handleUseMyLocation = () => {
    if (locStatus !== "granted") return
    cameraRef.current?.easeTo({
      center: [userLocation.longitude, userLocation.latitude],
      zoom: MAP_CONFIG.nearbyZoom,
      duration: 500,
    })
    onChange({ latitude: userLocation.latitude, longitude: userLocation.longitude })
  }

  const handleRetry = () => {
    setMapError(null)
    setMapReady(false)
    setRetryKey((k) => k + 1)
  }

  if (mapError) {
    const forbidden = /\b(401|403)\b/.test(mapError)
    return (
      <View style={[s.container, { backgroundColor: colors.card }, style]}>
        <ErrorBlock
          message={
            forbidden
              ? "MapTiler rechazó la solicitud. Revisá que la API key no tenga restricción de orígenes (Allowed origins / HTTP referrers) — una app móvil no envía Origin, así que cualquier restricción la bloquea. Dejala sin restringir."
              : "No pudimos cargar el mapa. Revisá tu conexión."
          }
          onRetry={handleRetry}
        />
      </View>
    )
  }

  if (!mapStyleSpec) {
    return (
      <View style={[s.container, { backgroundColor: colors.card }, style]}>
        <LoadingBlock />
      </View>
    )
  }

  return (
    <View
      style={[s.container, style]}
      // Belt-and-suspenders for the "map inside a ScrollView" gesture fight:
      // the moment a finger lands on the map, pause the parent scroll; the
      // region-change handlers below cover the case where the native map view
      // swallows the touch before RN sees it.
      onTouchStart={() => onInteractionChange?.(true)}
      onTouchEnd={() => onInteractionChange?.(false)}
      onTouchCancel={() => onInteractionChange?.(false)}
    >
      <Map
        key={retryKey}
        style={s.flex1}
        mapStyle={mapStyleSpec}
        onDidFinishLoadingMap={() => setMapReady(true)}
        onDidFailLoadingMap={() => setMapError("map load failed")}
        onRegionWillChange={() => onInteractionChange?.(true)}
        onRegionDidChange={() => onInteractionChange?.(false)}
        onPress={(e) => {
          const [lng, lat] = e.nativeEvent.lngLat
          onChange({ latitude: lat, longitude: lng })
        }}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{
            center: [initialCenter.longitude, initialCenter.latitude],
            zoom: MAP_CONFIG.nearbyZoom,
          }}
        />

        {locStatus === "granted" && (
          <Marker id="user-location" lngLat={[userLocation.longitude, userLocation.latitude]} anchor="center">
            <UserLocationMarker />
          </Marker>
        )}

        {value && (
          <Marker id="parking-location" lngLat={[value.longitude, value.latitude]} anchor="bottom">
            <LocationPinMarker />
          </Marker>
        )}
      </Map>

      {!mapReady && (
        <View style={[s.overlay, { backgroundColor: alpha(colors.background, 60) }]} pointerEvents="none">
          <LoadingBlock />
        </View>
      )}

      {mapReady && !value && (
        <View style={s.hintWrap} pointerEvents="none">
          <Text style={[s.hint, { backgroundColor: alpha(colors.background, 80), color: colors.foreground }]}>
            Tocá el mapa para marcar el punto
          </Text>
        </View>
      )}

      {mapReady && locStatus === "granted" && (
        <Pressable
          onPress={handleUseMyLocation}
          accessibilityLabel="Usar mi ubicación"
          style={[s.recenterBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Feather name="crosshair" size={16} color={colors.primary} />
        </Pressable>
      )}
    </View>
  )
}

const s = themedStyles(() => StyleSheet.create({
  flex1: { flex: 1 },
  container: { flex: 1, position: "relative", overflow: "hidden" },
  previewWrap: {
    position: "relative",
    borderRadius: 8,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  previewFallback: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    backgroundColor: alpha(colors.primary, 6),
  },
  previewFallbackText: { fontSize: 13, color: colors.foreground },
  previewTag: {
    position: "absolute",
    right: 8,
    bottom: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: alpha("#000000", 60),
  },
  previewTagText: { fontSize: 11, color: "#fff", fontWeight: "600" },
  overlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  hintWrap: { position: "absolute", top: 10, left: 0, right: 0, alignItems: "center" },
  hint: { fontSize: 11, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, overflow: "hidden" },
  recenterBtn: {
    position: "absolute",
    bottom: 12,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
}))
