import { createContext, useContext, useState, type ReactNode } from 'react'

// Same in-memory screen-stack pattern as ParkApp's src/nav.tsx — no react-navigation.
export type Screen =
  | 'dashboard'
  | 'parkings' | 'parking-detail'
  | 'users' | 'user-detail'
  | 'reservations' | 'reservation-detail'
  | 'incidents' | 'incident-detail'
  | 'penalties' | 'penalty-detail'
  | 'settlements' | 'settlement-detail'
  | 'reports'
  | 'profile'

type Params = Record<string, unknown>

type NavCtx = {
  screen: Screen
  params: Params
  navigate: (s: Screen, p?: Params) => void
  back: () => void
  canBack: boolean
  reset: (s: Screen, p?: Params) => void
}

const Ctx = createContext<NavCtx>({} as NavCtx)

export function NavProvider({ children }: { children: ReactNode }) {
  // Default landing screen — overridden by Root()'s single-parking redirect
  // when the caller owns exactly one parking (see useOwnParkingsShape).
  const [stack, setStack] = useState<Array<{ screen: Screen; params: Params }>>([
    { screen: 'parkings', params: {} },
  ])

  const navigate = (screen: Screen, params: Params = {}) =>
    setStack(s => [...s, { screen, params }])

  const back = () =>
    setStack(s => (s.length > 1 ? s.slice(0, -1) : s))

  const reset = (screen: Screen, params: Params = {}) =>
    setStack([{ screen, params }])

  const cur = stack[stack.length - 1]

  return (
    <Ctx.Provider value={{ screen: cur.screen, params: cur.params, navigate, back, canBack: stack.length > 1, reset }}>
      {children}
    </Ctx.Provider>
  )
}

export const useNav = () => useContext(Ctx)
