import Auth0 from 'react-native-auth0'
import { ENV } from '../config/env'

let client: Auth0 | null = null

/**
 * Lazily-built Auth0 client, so dev mode (no domain/clientId) never constructs
 * one. Throws a readable error when auth0 mode is on but .env is incomplete.
 */
export function getAuth0(): Auth0 {
  if (!client) {
    if (!ENV.auth0Domain || !ENV.auth0ClientId || !ENV.auth0Audience) {
      throw new Error(
        'Falta configurar Auth0: EXPO_PUBLIC_AUTH0_DOMAIN, EXPO_PUBLIC_AUTH0_CLIENT_ID y EXPO_PUBLIC_AUTH0_AUDIENCE en el .env.',
      )
    }
    client = new Auth0({ domain: ENV.auth0Domain, clientId: ENV.auth0ClientId })
  }
  return client
}
