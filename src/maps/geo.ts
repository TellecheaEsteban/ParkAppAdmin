// GeoJSON Point helpers — the wire shape for a parking's location.
// Mirrors ParkAppManager/src/common/geo.ts. Coordinates are [longitude, latitude]
// (GeoJSON order), which is also MapLibre's `lngLat` order.
import type { Coords } from "../location/useUserLocation"

export type GeoPoint = { type: "Point"; coordinates: [number, number] }

export function toGeoPoint(c: Coords): GeoPoint {
  return { type: "Point", coordinates: [c.longitude, c.latitude] }
}

export function fromGeoPoint(p: GeoPoint | null | undefined): Coords | null {
  if (!p || p.type !== "Point" || !Array.isArray(p.coordinates)) return null
  const [longitude, latitude] = p.coordinates
  return { latitude, longitude }
}

export function sameCoords(a: Coords | null, b: Coords | null): boolean {
  if (!a || !b) return a === b
  return Math.abs(a.latitude - b.latitude) < 1e-9 && Math.abs(a.longitude - b.longitude) < 1e-9
}
