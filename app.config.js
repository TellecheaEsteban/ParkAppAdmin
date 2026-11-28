// Extends app.json. The react-native-auth0 config plugin needs the tenant
// domain at prebuild time (it registers the login callback URL scheme), so it's
// added from .env here — and only when a domain is set, since the plugin
// refuses to run without one and dev mode doesn't need it.
module.exports = ({ config }) => {
  const domain = process.env.EXPO_PUBLIC_AUTH0_DOMAIN?.trim()
  if (!domain) return config
  return {
    ...config,
    plugins: [...(config.plugins ?? []), ['react-native-auth0', { domain }]],
  }
}
