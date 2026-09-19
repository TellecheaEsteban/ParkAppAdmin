// Mirrors ParkAppManager's src/auth/principal.ts — the identity + reach of the
// signed-in admin. Screens read `principal.scope` to decide what to request;
// they never see tokens.

/** "own" — an admin: full access to their own parkings. "employee" — parking
 *  staff: only Reservas, only their authorised parkings. */
export type AdminScope = "own" | "employee"

export interface Principal {
  kind: "admin" | "employee"
  id: string
  name: string
  email: string
  scope: AdminScope
  /** Set for employees — the parkings they are authorised for. */
  parkingIds?: string[]
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("")
}
