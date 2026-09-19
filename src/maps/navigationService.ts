// Encapsulates "Cómo llegar" everywhere in the app. No screen should call
// Linking.openURL for directions directly — always through this service, so
// swapping the target (e.g. a different maps app) is a one-file change.
// Ported verbatim from ParkApp/src/maps/navigationService.ts.
import { Linking } from "react-native"

export const navigationService = {
  async openDirections(destination: { latitude: number; longitude: number }): Promise<void> {
    const { latitude, longitude } = destination
    const url = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=driving`
    try {
      const supported = await Linking.canOpenURL(url)
      await Linking.openURL(supported ? url : `https://maps.google.com/?q=${latitude},${longitude}`)
    } catch {
      // Silently ignore — there is no in-app fallback for "no maps app available".
    }
  },
}
