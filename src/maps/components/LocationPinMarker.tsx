// Visual-only location pin rendered inside a MapLibre <Marker anchor="bottom">.
// Positioning is handled entirely by MapLibre via the Marker's `lngLat` — this
// component only owns what the pin looks like. Same react-native-svg pattern as
// ParkApp/src/maps/components/ParkingMarker.tsx.
import Svg, { Path, Circle } from "react-native-svg"
import { colors } from "../../theme"

export function LocationPinMarker({ color = colors.primary }: { color?: string }) {
  return (
    <Svg width={32} height={40} viewBox="0 0 32 40">
      {/* teardrop */}
      <Path
        d="M16 0C7.7 0 1 6.7 1 15c0 10.5 13.2 23.6 13.8 24.2a1.7 1.7 0 0 0 2.4 0C17.8 38.6 31 25.5 31 15 31 6.7 24.3 0 16 0z"
        fill={color}
        stroke="#FFFFFF"
        strokeWidth={2}
      />
      <Circle cx={16} cy={15} r={5.5} fill="#FFFFFF" />
    </Svg>
  )
}
