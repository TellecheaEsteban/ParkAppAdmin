#!/usr/bin/env node
// Applies the Lugo look to the Auth0 Universal Login page via the Management API.
//
//   node --env-file=.env scripts/auth0-branding.mjs              # theme + logo + colors
//   node --env-file=.env scripts/auth0-branding.mjs --template   # also the page template (needs a custom domain)
//   node --env-file=.env scripts/auth0-branding.mjs --emails     # also the Spanish email templates
//   node --env-file=.env scripts/auth0-branding.mjs --dry-run    # print what would be sent
//
// Env (.env, never committed):
//   EXPO_PUBLIC_AUTH0_DOMAIN     tenant domain (already used by the app)
//   AUTH0_MGMT_CLIENT_ID         Machine-to-Machine app on the "Auth0 Management API" with
//   AUTH0_MGMT_CLIENT_SECRET     read:branding + update:branding; --emails also needs
//                                read:email_provider + read/create/update:email_templates
//   LUGO_ASSETS_URL              where auth0/lugo-assets/ is published (logo, landing pages)
//   LUGO_LOGO_URL                optional override; default <LUGO_ASSETS_URL>/lugo-logo-light.svg
//   LUGO_EMAIL_FROM              optional sender, e.g. "Lugo <no-reply@lugo.com>"
//
// Sources of truth: auth0/universal-login/ (theme + page template), auth0/emails/
// (email bodies) and auth0/lugo-assets/ (what gets published to LUGO_ASSETS_URL).

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = new Set(process.argv.slice(2))
const dryRun = args.has('--dry-run')
const withTemplate = args.has('--template')
const withEmails = args.has('--emails')

// Spanish email templates + the Lugo page each link lands on afterwards.
const EMAIL_TEMPLATES = [
  { template: 'verify_email', subject: 'Confirmá tu email de Lugo', page: 'email-verificado' },
  { template: 'reset_email', subject: 'Restablecé tu contraseña de Lugo', page: 'contrasena-actualizada' },
]

const domain = (process.env.AUTH0_DOMAIN || process.env.EXPO_PUBLIC_AUTH0_DOMAIN || '').trim()
const clientId = process.env.AUTH0_MGMT_CLIENT_ID
const clientSecret = process.env.AUTH0_MGMT_CLIENT_SECRET
// Base URL of the published auth0/lugo-assets/ folder (GitHub Pages).
const assetsUrl = (process.env.LUGO_ASSETS_URL || '').trim().replace(/\/+$/, '')
const logoUrl = (process.env.LUGO_LOGO_URL || '').trim() || (assetsUrl ? `${assetsUrl}/lugo-logo-light.svg` : '')
const emailFrom = (process.env.LUGO_EMAIL_FROM || '').trim()

if (withEmails && !assetsUrl) {
  console.error('--emails needs LUGO_ASSETS_URL (where auth0/lugo-assets/ is published).')
  process.exit(1)
}

const theme = JSON.parse(await readFile(path.join(root, 'auth0/universal-login/theme.json'), 'utf8'))
if (logoUrl) theme.widget.logo_url = logoUrl

// Tenant-wide branding (also used by emails and the classic experience).
const branding = {
  colors: { primary: theme.colors.primary_button, page_background: theme.page_background.background_color },
  ...(logoUrl ? { logo_url: logoUrl } : {}),
}

if (!logoUrl) console.warn('! LUGO_LOGO_URL is not set: the login page will keep its current logo.')

if (dryRun) {
  console.log(JSON.stringify({ domain, branding, theme, template: withTemplate }, null, 2))
  process.exit(0)
}

if (!domain || !clientId || !clientSecret) {
  console.error('Missing EXPO_PUBLIC_AUTH0_DOMAIN / AUTH0_MGMT_CLIENT_ID / AUTH0_MGMT_CLIENT_SECRET in .env')
  process.exit(1)
}

const base = `https://${domain}`

async function call(method, url, body, token) {
  const res = await fetch(base + url, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) {
    const err = new Error(`${method} ${url} -> ${res.status} ${data?.message || data?.error_description || text}`)
    err.status = res.status
    throw err
  }
  return data
}

const { access_token: token } = await call('POST', '/oauth/token', {
  grant_type: 'client_credentials',
  client_id: clientId,
  client_secret: clientSecret,
  audience: `${base}/api/v2/`,
})

await call('PATCH', '/api/v2/branding', branding, token)
console.log('✓ branding (colors, logo)')

// One theme per tenant: update it if it exists, otherwise create it.
let existing = null
try {
  existing = await call('GET', '/api/v2/branding/themes/default', null, token)
} catch (e) {
  if (e.status !== 404) throw e
}
if (existing?.themeId) {
  await call('PATCH', `/api/v2/branding/themes/${existing.themeId}`, theme, token)
  console.log(`✓ theme updated (${existing.themeId})`)
} else {
  const created = await call('POST', '/api/v2/branding/themes', theme, token)
  console.log(`✓ theme created (${created.themeId})`)
}

if (withEmails) {
  // Auth0 only lets you customize templates when emails go through your own
  // provider (SMTP, SendGrid, Resend, ...), not its built-in test sender.
  let provider = null
  try {
    provider = await call('GET', '/api/v2/emails/provider', null, token)
  } catch (e) {
    if (e.status !== 404) throw e
  }
  if (!provider) {
    console.error('✗ emails: the tenant has no custom email provider. Set one up in')
    console.error('  Branding > Email Provider, then re-run with --emails.')
    process.exitCode = 1
  } else {
    for (const t of EMAIL_TEMPLATES) {
      const body = (await readFile(path.join(root, `auth0/emails/${t.template}.html`), 'utf8'))
        .replaceAll('%%ASSETS%%', assetsUrl)
      const payload = {
        template: t.template,
        enabled: true,
        syntax: 'liquid',
        subject: t.subject,
        body,
        resultUrl: `${assetsUrl}/${t.page}/`,
        ...(emailFrom ? { from: emailFrom } : {}),
      }
      let exists = true
      try {
        await call('GET', `/api/v2/email-templates/${t.template}`, null, token)
      } catch (e) {
        if (e.status !== 404) throw e
        exists = false
      }
      if (exists) {
        await call('PATCH', `/api/v2/email-templates/${t.template}`, payload, token)
      } else {
        payload.from ??= provider.default_from_address
        if (!payload.from) throw new Error(`${t.template}: set LUGO_EMAIL_FROM (no default sender on the provider)`)
        await call('POST', '/api/v2/email-templates', payload, token)
      }
      console.log(`✓ email ${t.template} → ${payload.resultUrl}`)
    }
  }
}

if (withTemplate) {
  const template = await readFile(path.join(root, 'auth0/universal-login/page-template.html'), 'utf8')
  try {
    await call('PUT', '/api/v2/branding/templates/universal-login', { template }, token)
    console.log('✓ page template')
  } catch (e) {
    console.error(`✗ page template: ${e.message}`)
    console.error('  Page templates need a custom domain on the tenant (Branding > Custom Domains).')
    process.exitCode = 1
  }
}
