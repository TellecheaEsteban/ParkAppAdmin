import { useMemo } from 'react'
import { parkingsApi, AdminParking } from '../api/admin.parkings.api'
import { useAsync } from './useAsync'

export type OwnParkingsShape =
  | { kind: 'empty' }
  | { kind: 'single'; parking: AdminParking }
  | { kind: 'multi'; count: number }

// A promise that never settles — used as the "fetch" for a disabled
// (`key === null`) caller. Deliberately NOT `Promise.resolve([])`: on the
// very next render after `key` flips from `null` to a real id, `useAsync`'s
// `load` identity changes but its *effect* (the thing that actually starts
// the new fetch and resets `state`) only runs after that render commits —
// so for one render, `key` is already the new caller but `state` is still
// whatever the disabled call left behind. A resolved `[]` there computed a
// bogus `{ kind: 'empty' }` shape for that one render, which Root() then
// latched onto as "the answer" and never revisited — a single-parking owner
// (whose real shape arrives a moment later) would silently keep seeing the
// parkings list forever. Leaving the disabled fetch permanently pending
// means `state.status` just stays `'loading'` through that gap instead of
// lying, so nothing downstream can lock in a wrong answer.
const NEVER_RESOLVES = new Promise<AdminParking[]>(() => {})

/**
 * Whether the caller (an admin) owns zero, exactly one, or several parkings.
 * Most owners have exactly one — this drives whether the app skips straight
 * to that parking's own detail as "home" (no Dashboard/Estacionamientos
 * detour) or keeps the full multi-parking flow. `shape` is `null` while
 * loading/on error; check `status` first.
 *
 * `key` is the caller's identity (e.g. `principal.id`) — pass `null` for
 * callers that shouldn't hit `GET /admin/parkings` at all (an employee
 * principal gets 403'd by that endpoint). Passing the identity itself,
 * rather than a plain `enabled` boolean, matters: it's what makes this
 * refetch when the *signed-in admin changes* (e.g. switching from María to
 * Diego in the dev quick-pick) instead of silently keeping the previous
 * admin's list around because "enabled" never stopped being `true`.
 */
export function useOwnParkingsShape(key: string | null) {
  const state = useAsync(() => (key ? parkingsApi.list() : NEVER_RESOLVES), [key])

  // Memoized on the underlying data (not recomputed as a fresh object on
  // every render) so a `useEffect` depending on `shape` only reacts to an
  // actual change — a plain object literal here would give every render a
  // new reference and fire that effect on every unrelated re-render.
  const shape = useMemo<OwnParkingsShape | null>(() => {
    if (!key || state.status !== 'success') return null
    const rows = state.data
    if (rows.length === 0) return { kind: 'empty' }
    if (rows.length === 1) return { kind: 'single', parking: rows[0] }
    return { kind: 'multi', count: rows.length }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, state.status, state.status === 'success' ? state.data : null])

  return {
    status: state.status,
    shape,
    error: state.status === 'error' ? state.error : null,
    reload: state.reload,
  }
}
