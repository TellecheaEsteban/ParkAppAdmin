import { createContext, useContext, useState, type ReactNode } from 'react'

// Same in-memory screen-stack pattern as ParkApp's src/nav.tsx — no react-navigation.
export type Screen =
  | 'dashboard'
  | 'parkings' | 'parking-detail'
  | 'users' | 'user-detail'
  | 'reservations' | 'reservation-detail'
  | 'incidents' | 'incident-detail'
  | 'penalties' | 'penalty-detail'
  | 'commissions'
  | 'settlements' | 'settlement-detail'
  | 'reports'
  | 'audit'
  | 'configuration'

type Params = Record<string, unknown>

type NavCtx = {
  screen: Screen
  params: Params
  navigate: (s: Screen, p?: Params) => void
  back: () => void
  canBack: boolean
  reset: (s: Screen) => void
}

const Ctx = createContext<NavCtx>({} as NavCtx)

export function NavProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Array<{ screen: Screen; params: Params }>>([
    { screen: 'dashboard', params: {} },
  ])

  const navigate = (screen: Screen, params: Params = {}) =>
    setStack(s => [...s, { screen, params }])

  const back = () =>
    setStack(s => (s.length > 1 ? s.slice(0, -1) : s))

  const reset = (screen: Screen) =>
    setStack([{ screen, params: {} }])

  const cur = stack[stack.length - 1]

  return (
    <Ctx.Provider value={{ screen: cur.screen, params: cur.params, navigate, back, canBack: stack.length > 1, reset }}>
      {children}
    </Ctx.Provider>
  )
}

export const useNav = () => useContext(Ctx)
