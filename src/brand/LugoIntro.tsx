import { useEffect, useRef } from 'react'
import { StyleSheet, View } from 'react-native'
import LottieView from 'lottie-react-native'

/**
 * Animated Lugo intro (Lottie, 3.9s, plays once). From the "intro lugo logo nuevo indigo"
 * kit: letters rise, the pin drops in as the "o", the parking lot rises and three cars
 * back in, then everything fades to the background.
 */

// Screen background for each version. A native splash, if added, should use these same colors.
export const INTRO_BG = { light: '#F6F5FF', dark: '#0D0B1F' } as const

const SOURCES = {
  light: require('./lugo-intro-light.json'),
  dark: require('./lugo-intro-dark.json'),
}

// The animation lasts 3.9s; if Lottie ever fails to report the end, move on anyway.
const FALLBACK_MS = 5500

type Props = {
  scheme: 'light' | 'dark'
  onDone?: () => void
}

export function LugoIntro({ scheme, onDone }: Props) {
  const doneRef = useRef(false)
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  const finish = () => {
    if (doneRef.current) return
    doneRef.current = true
    onDoneRef.current?.()
  }

  useEffect(() => {
    const t = setTimeout(finish, FALLBACK_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: INTRO_BG[scheme] }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Lugo"
    >
      <LottieView
        source={SOURCES[scheme]}
        autoPlay
        loop={false}
        resizeMode="contain"
        style={StyleSheet.absoluteFill}
        onAnimationFinish={(cancelled) => { if (!cancelled) finish() }}
      />
    </View>
  )
}
