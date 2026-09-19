// Thin abstraction around expo-location. Denied/unavailable permission never
// blocks the app — it just falls back to a default city-center location.
// Ported from ParkApp/src/location/useUserLocation.ts.
import { useEffect, useState } from "react"
import { Linking } from "react-native"
import * as Location from "expo-location"
import { MAP_CONFIG } from "../config/mapConfig"

export type Coords = { latitude: number; longitude: number }

export type UserLocationState = {
  coords: Coords
  status: "loading" | "granted" | "denied"
}

export function useUserLocation(): UserLocationState {
  const [state, setState] = useState<UserLocationState>({
    coords: MAP_CONFIG.defaultCenter,
    status: "loading",
  })

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      let granted = false
      try {
        const { status } = await Location.requestForegroundPermissionsAsync()
        granted = status === "granted"
      } catch {
        granted = false
      }

      if (!granted) {
        if (!cancelled) setState({ coords: MAP_CONFIG.defaultCenter, status: "denied" })
        return
      }

      try {
        const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
        if (!cancelled) {
          setState({
            coords: { latitude: position.coords.latitude, longitude: position.coords.longitude },
            status: "granted",
          })
        }
      } catch {
        if (!cancelled) setState({ coords: MAP_CONFIG.defaultCenter, status: "denied" })
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  return state
}

export type LocationPermissionResult = "granted" | "denied" | "settings-opened"

/** Permission prompt for an explicit "allow" tap. Once the user has denied it
 *  once, both platforms stop showing the dialog (`canAskAgain` goes false) —
 *  in that case we send the user to the OS settings screen instead. Callers
 *  should treat 'settings-opened' as "wait, don't navigate away yet". */
export async function requestLocationPermission(): Promise<LocationPermissionResult> {
  try {
    const current = await Location.getForegroundPermissionsAsync()
    if (current.status === Location.PermissionStatus.GRANTED) return "granted"

    if (!current.canAskAgain) {
      await Linking.openSettings()
      return "settings-opened"
    }

    const { status } = await Location.requestForegroundPermissionsAsync()
    return status === "granted" ? "granted" : "denied"
  } catch {
    return "denied"
  }
}

/** Current OS permission state, without prompting. */
export async function getLocationPermissionStatus(): Promise<Location.PermissionStatus> {
  try {
    const { status } = await Location.getForegroundPermissionsAsync()
    return status
  } catch {
    return Location.PermissionStatus.UNDETERMINED
  }
}
