// In-memory record of the current dev identity's email.
//
// The dev auth token lives in expo-secure-store; on some devices/emulators
// SecureStore silently fails to persist, which would make every request fall
// back to the backend's DEV_ADMIN_EMAIL regardless of who is "logged in". To be
// robust, the HTTP client also sends this email as an `x-admin-email` header in
// dev mode — the backend accepts it as an identity source. Ignored under Auth0.
let currentEmail: string | null = null

export function setDevIdentity(email: string | null): void {
  currentEmail = email
}

export function getDevIdentity(): string | null {
  return currentEmail
}
