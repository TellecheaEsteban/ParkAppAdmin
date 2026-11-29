---
name: lugo-brand
description: Lugo brand identity (logo files, color palette, light/dark usage, Auth0 login branding). Use before building or restyling any user-facing UI for Lugo / ParkApp (screens, splash, icons, login, emails, web pages), and whenever the Auth0 login page look needs changing.
---

# Lugo brand

**Lugo** is the brand of the ParkApp platform (parking reservations). Wordmark:
lowercase "lug" + a map pin that stands in for the "o".

The source of truth is the animated intro kit ("intro lugo logo nuevo indigo"):
`src/brand/lugo-intro-{light,dark}.json` (Lottie, 720×1280, 60fps, 3.9s), played by
`src/brand/LugoIntro.tsx`. The static logo files below were exported from the
**final frame** of those files, so they match the animation exactly.

## Logo files (`brand/`)

| File | Use on | Letters | Pin |
|---|---|---|---|
| `brand/lugo-logo-light.svg` | light backgrounds | `#17153A` | `#4F46E5` |
| `brand/lugo-logo-dark.svg` | dark backgrounds | `#EEEDFF` | `#8B85FF` |
| `brand/lugo-pin.svg` | icon / avatar / favicon | none | `#4F46E5` |

The pin's hole is a real cutout (`fill-rule="evenodd"`), so it shows the background.
If the kit changes, regenerate the SVGs from the Lottie: take the `logo` asset's layers
(`pin`, `letter-g`, `letter-u`, `letter-l`) and convert each `sh` path to SVG cubic
Béziers (`v`+`o` → `v`+`i`). All layer transforms are identity on the last frame.
Never redraw the logo by hand or set it in a font.

## Palette

Indigo is the main color, lavender is its tint on dark backgrounds, and gold is the accent.

| Token | Light | Dark | Notes |
|---|---|---|---|
| background | `#F6F5FF` | `#0D0B1F` | `INTRO_BG` in `LugoIntro.tsx` |
| ink (text, wordmark) | `#17153A` | `#EEEDFF` | |
| primary (pin, CTAs) | `#4F46E5` | `#8B85FF` | |
| primary hover/pressed | `#3B35A9` | `#7D78E6` | |
| primary tints | `#6C64E9` `#746DEB` | `#9E99FF` `#A49FFF` | |
| deep indigo | `#302B87` `#252346` | `#302B87` `#17153A` | glows, dark surfaces |
| accent gold | `#E7B223` | `#E7B223` | sparingly: highlights, the second car |
| gold shades | `#EBBF47` `#C7991E` | same | |
| muted text | `#6B6A80` | `#A7A6B3` | |
| hairline | `#E4E4F5` | `#35334E` | |

Rules:
- One primary action per screen in indigo. Gold is an accent only, never for body text
  or primary buttons.
- On dark backgrounds use the lavender `#8B85FF` for the pin and accents, not `#4F46E5`
  (too little contrast).
- Light mode is the canonical brand look; both modes ship.
- The admin app (`src/theme.tsx`) and lugo-web (`src/app/globals.css` in
  `Desktop/App/Parkapp/lugo-web`) share the same "Índigo noche" tokens:
  surface `#FFFFFF`/`#15122E`, surface-2 `#ECEBFF`/`#1D1A3D`, border `#DCDAF5`/`#2A2650`,
  muted text `#5B5885`/`#9C98CC`, primary hover `#4338CA`/`#A5A0FF`, text on primary
  `#FFFFFF`/`#0D0B1F`, accent amber `#F59E0B`/`#FBBF24`. Change them in both places.
- In the app, the logo is `src/brand/LugoLogo.tsx` (react-native-svg, generated from
  `brand/lugo-logo-light.svg`, colored by the active theme).
- Shapes: cards 16 radius, buttons/inputs 12, chips and pills fully rounded; touch
  targets ≥ 44 px. Font on lugo-web is Plus Jakarta Sans; the app still uses the
  system font.

## Auth0 login page (Universal Login)

The browser login is Auth0's hosted page. Its Lugo look is kept in code here:

- `auth0/universal-login/theme.json` sets the widget's colors, borders, fonts, logo and page background.
  It is the Management API `branding/themes` body.
- `auth0/universal-login/page-template.html` is a Liquid frame around the widget (gradient
  background, tagline that changes on `application.name`, footer). **Needs a custom domain.**
- `scripts/auth0-branding.mjs` applies them, through npm scripts (descriptions are in
  `package.json` → `scripts-info`): `npm run auth0:login-theme` (theme + logo),
  `auth0:emails` (+ email templates), `auth0:login-template` (+ page template) and
  `auth0:preview` (dry run, changes nothing).
  It needs `AUTH0_MGMT_CLIENT_ID` / `AUTH0_MGMT_CLIENT_SECRET` (an M2M app on the
  Management API with `read:branding` + `update:branding`) and `LUGO_LOGO_URL`, a public
  HTTPS URL of `brand/lugo-logo-light.svg`.

- `auth0/emails/{verify_email,reset_email}.html` are the Spanish email bodies (table
  layout, inline styles, PNG logo because Gmail blocks SVG). `%%ASSETS%%` gets replaced
  by `LUGO_ASSETS_URL` and `{{ url }}` / `{{ user.email }}` are Auth0 Liquid. Applied with
  `--emails`, which also sets each template's `resultUrl` to a Lugo page. Auth0 only
  allows this with a custom email provider (Branding > Email Provider).
- `auth0/lugo-assets/` is the content of the public GitHub Pages repo
  (`LUGO_ASSETS_URL`): logo SVG/PNG, `email-verificado/` and `contrasena-actualizada/`
  (landing pages after the email links; they read Auth0's `?success=&message=`).
  Publish changes by copying this folder into that repo.

Change the look by editing those files and re-running the script, not in the dashboard
(dashboard edits get overwritten on the next run). Text and translations
(`/api/v2/prompts/{prompt}/custom-text/es`) and fully custom screens (Advanced
Customizations for Universal Login) are separate steps, not done yet.
