// Visual-only user-position dot rendered inside a MapLibre <Marker anchor="center">.
// Deliberately NOT MapLibre's built-in <UserLocation> component — that owns its
// own native GPS subscription (a second location source independent of
// expo-location), which would duplicate src/location/useUserLocation.ts.
// Ported verbatim from ParkApp/src/maps/components/UserLocationMarker.tsx.
import { View, StyleSheet } from "react-native"

import { themedStyles } from '../../theme'
export function UserLocationMarker() {
  return (
    <View style={s.ring}>
      <View style={s.dot} />
    </View>
  )
}

const s = themedStyles(() => StyleSheet.create({
  ring: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(59,130,246,0.25)" },
  dot: { width: 14, height: 14, borderRadius: 7, backgroundColor: "#3B82F6", borderWidth: 2, borderColor: "white" },
}))
