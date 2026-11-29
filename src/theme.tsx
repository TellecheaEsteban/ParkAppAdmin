// Lugo design tokens: the "Índigo noche" palette, the same tokens as lugo-web's
// src/app/globals.css (see the lugo-brand skill). Light and dark, chosen by
// <ThemeProvider> from the user's setting: Automático (follows the phone),
// Claro or Oscuro.
//
// How live switching works without threading a hook through every component:
//  - `colors` is a live view: `colors.primary` returns the ACTIVE palette's value
//    at the moment it's read (i.e. during render).
//  - `themedStyles(() => StyleSheet.create({...}))` builds one sheet per scheme,
//    lazily, and `s.foo` returns the active scheme's style.
//  - On a scheme change, App.tsx re-keys the screen tree with `scheme` (below
//    the auth and nav providers, so the session and the screen stack survive),
//    so every component re-renders and picks up the new values.
// Rule: never capture `colors.x` in a module-level constant (it would freeze the
// value at import time). Read it inside a component or a function instead.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Appearance, useColorScheme } from 'react-native'
import * as SecureStore from 'expo-secure-store'

export type Scheme = 'light' | 'dark'
export type ThemeMode = 'system' | 'light' | 'dark'

export interface Palette {
  background: string
  foreground: string
  card: string
  cardForeground: string
  primary: string
  primaryPressed: string
  primaryForeground: string
  secondary: string
  secondaryForeground: string
  muted: string
  mutedForeground: string
  accent: string
  accentForeground: string
  border: string
  sidebarBg: string
  sidebarBorder: string
  /** Backdrop behind modals and sheets. */
  overlay: string
  // Status colors (badges, KPIs). Darker in light mode so text stays readable.
  emerald: string
  amber: string
  blue: string
  red: string
  orange: string
  purple: string
  slate: string
}

export const palettes: Record<Scheme, Palette> = {
  light: {
    background: '#F6F5FF',
    foreground: '#17153A',
    card: '#FFFFFF',
    cardForeground: '#17153A',
    primary: '#4F46E5',
    primaryPressed: '#4338CA',
    primaryForeground: '#FFFFFF',
    secondary: '#ECEBFF',
    secondaryForeground: '#3B3870',
    muted: '#ECEBFF',
    mutedForeground: '#5B5885',
    accent: '#F59E0B',
    accentForeground: '#17153A',
    border: '#DCDAF5',
    sidebarBg: '#FFFFFF',
    sidebarBorder: '#DCDAF5',
    overlay: 'rgba(23,21,58,0.45)',
    emerald: '#059669',
    amber: '#D97706',
    blue: '#2563EB',
    red: '#DC2626',
    orange: '#EA580C',
    purple: '#7C3AED',
    slate: '#64748B',
  },
  dark: {
    background: '#0D0B1F',
    foreground: '#EEEDFF',
    card: '#15122E',
    cardForeground: '#EEEDFF',
    primary: '#8B85FF',
    primaryPressed: '#A5A0FF',
    primaryForeground: '#0D0B1F',
    secondary: '#1D1A3D',
    secondaryForeground: '#C9C6EE',
    muted: '#1D1A3D',
    mutedForeground: '#9C98CC',
    accent: '#FBBF24',
    accentForeground: '#0D0B1F',
    border: '#2A2650',
    sidebarBg: '#110E26',
    sidebarBorder: '#2A2650',
    overlay: 'rgba(5,4,15,0.7)',
    emerald: '#34D399',
    amber: '#FBBF24',
    blue: '#60A5FA',
    red: '#F87171',
    orange: '#FB923C',
    purple: '#C084FC',
    slate: '#94A3B8',
  },
}

// The active scheme. Written by ThemeProvider during render (before its
// children render), read by `colors` and `themedStyles`.
let activeScheme: Scheme = Appearance.getColorScheme() === 'light' ? 'light' : 'dark'

export function getActiveScheme(): Scheme {
  return activeScheme
}

/** Live view of the active palette (see the header comment). */
export const colors: Palette = new Proxy({} as Palette, {
  get: (_t, key: string) => palettes[activeScheme][key as keyof Palette],
})

/**
 * A StyleSheet per scheme, built lazily from a factory that reads `colors`.
 * Use exactly like a StyleSheet: `const s = themedStyles(() => StyleSheet.create({...}))`.
 */
export function themedStyles<T extends object>(factory: () => T): T {
  const cache: Partial<Record<Scheme, T>> = {}
  const sheetFor = (scheme: Scheme): T => {
    if (!cache[scheme]) {
      const prev = activeScheme
      activeScheme = scheme
      try {
        cache[scheme] = factory()
      } finally {
        activeScheme = prev
      }
    }
    return cache[scheme]!
  }
  return new Proxy({} as T, {
    get: (_t, key) => sheetFor(activeScheme)[key as keyof T],
  })
}

/** '#RRGGBB' + 0-100 -> '#RRGGBBAA' (percent opacity as a hex alpha suffix). */
export function alpha(hex: string, percent: number): string {
  const a = Math.round((percent / 100) * 255)
  return hex + a.toString(16).padStart(2, '0').toUpperCase()
}

export const MONO = 'monospace'

// ---------------------------------------------------------------------------
// Provider + hook
// ---------------------------------------------------------------------------
const STORAGE_KEY = 'lugo-theme-mode'

interface ThemeValue {
  mode: ThemeMode
  scheme: Scheme
  setMode: (mode: ThemeMode) => void
}

const ThemeCtx = createContext<ThemeValue>({ mode: 'system', scheme: activeScheme, setMode: () => {} })

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme()
  const [mode, setModeState] = useState<ThemeMode>('system')

  // Restore the saved choice. Until it loads the app follows the phone, and the
  // launch intro covers that moment anyway.
  useEffect(() => {
    SecureStore.getItemAsync(STORAGE_KEY)
      .then(v => { if (v === 'light' || v === 'dark' || v === 'system') setModeState(v) })
      .catch(() => {})
  }, [])

  const setMode = (m: ThemeMode) => {
    setModeState(m)
    SecureStore.setItemAsync(STORAGE_KEY, m).catch(() => {})
  }

  const scheme: Scheme = mode === 'system' ? (system === 'light' ? 'light' : 'dark') : mode
  // Set during render so this render's children already read the new palette.
  activeScheme = scheme

  const value = useMemo(() => ({ mode, scheme, setMode }), [mode, scheme])

  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>
}

export function useTheme(): ThemeValue {
  return useContext(ThemeCtx)
}
