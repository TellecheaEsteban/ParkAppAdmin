// Map provider configuration, centralized so MapTiler (or any future provider)
// is a one-file swap — src/maps/ParkingLocationPicker.tsx is the only consumer,
// screens never read these values directly.
//
// Ported from ParkApp/src/config/mapConfig.ts. ParkAppAdmin is dark-only, so the
// light/dark branching is collapsed to a single dark style; `fetchThemedMapStyle`
// and `shouldKeepLayer` are otherwise unchanged.
import type { StyleSpecification } from "@maplibre/maplibre-react-native"
import { ENV } from "./env"

// Follows the app's light/dark scheme (src/theme.tsx).
export type MapTheme = "light" | "dark"

export const MAP_CONFIG = {
  provider: ENV.mapProvider,
  maptilerApiKey: ENV.maptilerApiKey,
  maptilerStyle: ENV.maptilerStyle,

  // Fallback center used when the device has no location yet (permission
  // pending/denied and no last-known fix). Obelisco, CABA.
  defaultCenter: { latitude: -34.6037, longitude: -58.3816 },
  defaultZoom: 14,
  nearbyZoom: 16,
}

// Recolors on top of the MapTiler base style so the map matches the app's own
// surfaces (Lugo "Índigo noche" tokens, see src/theme.tsx) instead of MapTiler's
// stock palette: flat background, indigo buildings, muted green/water.
export const MAP_STYLE_OVERRIDES = {
  buildingColor: { light: "#DCDAF5", dark: "#2A2650" } as Record<MapTheme, string>,
  backgroundColor: { light: "#F1F0FC", dark: "#15122E" } as Record<MapTheme, string>,
  greenColor: { light: "#D6ECDB", dark: "#1B3328" } as Record<MapTheme, string>,
  waterColor: { light: "#C9DBF5", dark: "#1A2A4A" } as Record<MapTheme, string>,
}

// Landcover/globallandcover layer ids that represent green/vegetated ground
// (parks, plazas, ramblas, campo) — matched by id since the same source-layer
// also carries non-green classes (Glacier, Sand) that should stay gray.
const GREEN_LAYER_IDS = new Set(["meadow", "scrub", "crop", "forest", "wood", "grass"])

/**
 * Builds the MapTiler style JSON URL. Empty when the provider is not configured.
 * The configured style is the dark one (e.g. "streets-v2-dark"); light mode uses
 * its light sibling ("streets-v2") so labels and roads have the right contrast.
 */
export function buildMapStyleUrl(theme: MapTheme = "dark"): string {
  if (MAP_CONFIG.provider !== "maptiler" || !MAP_CONFIG.maptilerApiKey) return ""
  const style = theme === "light" ? MAP_CONFIG.maptilerStyle.replace(/-dark$/, "") : MAP_CONFIG.maptilerStyle
  return `https://api.maptiler.com/maps/${style}/style.json?key=${MAP_CONFIG.maptilerApiKey}`
}

// NOTE: MapTiler's Static Maps API (a plain PNG URL, ideal for a preview inside a
// ScrollView) is a paid feature — the free key returns 403 (X-MAPTILER-FREE: 1).
// The location preview therefore uses a non-interactive live <Map> instead; see
// ParkingLocationPreview in src/maps/ParkingLocationPicker.tsx.

// MapTiler's full streets-v2 style ships ~90 layers — POI icons, 3D building
// extrusions, rail/aeroway/boundary lines, housenumbers, route shields, place
// labels, and a dozen landuse/water fills that sit ABOVE the background layer
// (masking the gray override almost everywhere). Keeping all of that also means
// MapLibre re-runs symbol collision + tessellation for ~90 layers on every zoom
// frame. We only want a flat gray canvas, green spaces, water, roads,
// street-name labels, and solid-color buildings, so this drops everything else
// rather than just recoloring on top of it.
function shouldKeepLayer(layer: { id: string; type: string; "source-layer"?: string }): boolean {
  if (layer.type === "background") return true

  const sourceLayer = layer["source-layer"]
  if (sourceLayer === "building") return layer.type === "fill" // drop the fill-extrusion (3D) variant

  if (sourceLayer === "landcover" || sourceLayer === "globallandcover") {
    return layer.type === "fill" && GREEN_LAYER_IDS.has(layer.id.toLowerCase())
  }

  if (sourceLayer === "water") return layer.type === "fill" // rivers/lakes/lagunas fill

  if (sourceLayer === "waterway") {
    const id = layer.id.toLowerCase()
    if (layer.type === "line") return id === "river"
    if (layer.type === "symbol") return id === "river labels"
    return false
  }

  if (sourceLayer === "water_name") {
    return layer.type === "symbol"
  }

  if (sourceLayer === "transportation") {
    if (layer.type !== "line") return false
    return !/rail|path|footway|pier|ferry|cablecar|construction|aqueduct/i.test(layer.id)
  }

  if (sourceLayer === "transportation_name") {
    return layer.type === "symbol" && layer.id.toLowerCase() === "road labels"
  }

  if (sourceLayer === "place") {
    return layer.type === "symbol" && layer.id.toLowerCase() === "place labels"
  }

  return false
}

/**
 * Fetches a MapTiler style, strips it down to background + green spaces + water +
 * roads + road labels + neighbourhood labels + buildings (see shouldKeepLayer),
 * and recolors what's left to match the app theme. Layers are matched by
 * `type`/`source-layer` rather than hardcoded ids, since MapTiler renames layer
 * ids across style versions but keeps those two fields stable.
 */
export async function fetchThemedMapStyle(styleUrl: string, theme: MapTheme): Promise<StyleSpecification> {
  const res = await fetch(styleUrl)
  if (!res.ok) throw new Error(`MapTiler style fetch failed: ${res.status}`)
  const style = (await res.json()) as StyleSpecification
  const backgroundColor = MAP_STYLE_OVERRIDES.backgroundColor[theme]
  const greenColor = MAP_STYLE_OVERRIDES.greenColor[theme]
  const waterColor = MAP_STYLE_OVERRIDES.waterColor[theme]

  // MapTiler ships a `maptiler_attribution` vector source that carries only an
  // attribution string (no `tiles`/`url`). No layer reads from it, and MapLibre
  // Native logs a "[ParseStyle]: source must have tiles" warning for it on every
  // style parse. Dropping it is a no-op visually and silences that warning.
  const sources = Object.fromEntries(
    Object.entries(style.sources).filter(([, source]) => "tiles" in source || "url" in source),
  )

  return {
    ...style,
    sources,
    layers: style.layers.filter(shouldKeepLayer).map((layer) => {
      if (layer.type === "background") {
        return { ...layer, paint: { ...layer.paint, "background-color": backgroundColor } }
      }
      if (layer.type === "fill" && layer["source-layer"] === "building") {
        return { ...layer, paint: { ...layer.paint, "fill-color": MAP_STYLE_OVERRIDES.buildingColor[theme] } }
      }
      if (layer.type === "fill" && GREEN_LAYER_IDS.has(layer.id.toLowerCase())) {
        return { ...layer, paint: { ...layer.paint, "fill-color": greenColor } }
      }
      if (layer.type === "fill" && layer["source-layer"] === "water") {
        return { ...layer, paint: { ...layer.paint, "fill-color": waterColor } }
      }
      if (layer.type === "line" && layer["source-layer"] === "waterway") {
        return { ...layer, paint: { ...layer.paint, "line-color": waterColor } }
      }
      return layer
    }),
  }
}
