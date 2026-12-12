import { createContext, useContext, useState, type ReactNode } from 'react'

// Same in-memory screen-stack pattern as ParkApp's src/nav.tsx — no react-navigation.
// The bottom tab bar (App.tsx) resets the stack to a tab's root screen; detail
// screens are pushed on top, so `root` tells which tab is active.
export type Screen =
  | 'home'
  | 'dashboard'
  | 'parkings' | 'parking-detail'
  | 'users' | 'user-detail'
  | 'reservations' | 'reservation-detail' | 'scan'
  | 'incidents' | 'incident-detail'
  | 'penalties' | 'penalty-detail'
  | 'settlements' | 'settlement-detail'
  | 'reports'
  | 'profile'

type Params = Record<string, unknown>

type NavCtx = {
  screen: Screen
  params: Params
  /** The bottom of the stack, i.e. the tab the user is in. */
  root: Screen
  navigate: (s: Screen, p?: Params) => void
  back: () => void
  canBack: boolean
  reset: (s: Screen, p?: Params) => void
}

const Ctx = createContext<NavCtx>({} as NavCtx)

export function NavProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Array<{ screen: Screen; params: Params }>>([
    { screen: 'home', params: {} },
  ])

  const navigate = (screen: Screen, params: Params = {}) =>
    setStack(s => [...s, { screen, params }])

  const back = () =>
    setStack(s => (s.length > 1 ? s.slice(0, -1) : s))

  const reset = (screen: Screen, params: Params = {}) =>
    setStack([{ screen, params }])

  const cur = stack[stack.length - 1]

  return (
    <Ctx.Provider value={{ screen: cur.screen, params: cur.params, root: stack[0].screen, navigate, back, canBack: stack.length > 1, reset }}>
      {children}
    </Ctx.Provider>
  )
}

export const useNav = () => useContext(Ctx)
