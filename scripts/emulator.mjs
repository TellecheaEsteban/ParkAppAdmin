#!/usr/bin/env node
// Starts the Android emulator, waits for it to boot and opens the Admin app.
//
//   npm run emulator                  start the emulator + open the installed app
//   npm run emulator:latest           also download and install the latest EAS
//                                     "preview" APK first
//   npm run emulator -- --avd Name    use a specific emulator (default: $EMULATOR_AVD,
//                                     or the first one Android Studio lists)
//   npm run emulator:latest -- --reinstall
//                                     if the installed app was signed with a different
//                                     key, uninstall it first (clears its data)
//
// The Android SDK is found via ANDROID_HOME / ANDROID_SDK_ROOT, or Android Studio's
// default install location.

import { spawn, spawnSync } from 'node:child_process'
import { existsSync, createWriteStream, mkdirSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const PACKAGE = 'com.anonymous.parkappadmin'
const BOOT_TIMEOUT_MS = 4 * 60_000
const isWin = process.platform === 'win32'
const exe = (name) => (isWin ? `${name}.exe` : name)

const args = process.argv.slice(2)
const flag = (name) => args.includes(`--${name}`)
const option = (name) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : undefined
}

const log = (msg) => console.log(`[emulator] ${msg}`)
function fail(msg) {
  console.error(`[emulator] ${msg}`)
  process.exit(1)
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ─── Android SDK ─────────────────────────────────────────────────────────────

function findSdk() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Android', 'Sdk'),
    join(homedir(), 'Library', 'Android', 'sdk'),
    join(homedir(), 'Android', 'Sdk'),
  ].filter(Boolean)
  const sdk = candidates.find((dir) => existsSync(join(dir, 'platform-tools', exe('adb'))))
  if (!sdk) fail('Android SDK not found. Install Android Studio, or set ANDROID_HOME to the SDK folder.')
  return sdk
}

const SDK = findSdk()
const ADB = join(SDK, 'platform-tools', exe('adb'))
const EMULATOR = join(SDK, 'emulator', exe('emulator'))

function adb(...a) {
  const r = spawnSync(ADB, a, { encoding: 'utf8' })
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() }
}

function runningEmulator() {
  const line = adb('devices').out.split('\n').find((l) => /^emulator-\d+\s+device\b/.test(l))
  return line?.split(/\s+/)[0]
}

// ─── Start + boot ────────────────────────────────────────────────────────────

function pickAvd() {
  const list = spawnSync(EMULATOR, ['-list-avds'], { encoding: 'utf8' }).stdout
    ?.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) ?? []
  const wanted = option('avd') ?? process.env.EMULATOR_AVD
  if (wanted) {
    if (!list.includes(wanted)) fail(`No emulator named "${wanted}". Available: ${list.join(', ') || 'none'}`)
    return wanted
  }
  if (!list.length) fail('No emulators found. Create one in Android Studio → Device Manager.')
  return list[0]
}

async function ensureEmulator() {
  const existing = runningEmulator()
  if (existing) {
    log(`Emulator already running (${existing}).`)
    return existing
  }
  const avd = pickAvd()
  log(`Starting ${avd}…`)
  // Detached so the emulator keeps running after this command exits.
  spawn(EMULATOR, ['-avd', avd], { detached: true, stdio: 'ignore' }).unref()

  const deadline = Date.now() + BOOT_TIMEOUT_MS
  while (Date.now() < deadline) {
    const serial = runningEmulator()
    if (serial && adb('-s', serial, 'shell', 'getprop', 'sys.boot_completed').out === '1') {
      log(`${avd} is ready (${serial}).`)
      return serial
    }
    await sleep(2000)
  }
  fail('The emulator did not finish booting in 4 minutes. Check the emulator window.')
}

// ─── Latest EAS build ────────────────────────────────────────────────────────

function latestApkUrl() {
  log('Looking up the latest finished EAS "preview" Android build…')
  const r = spawnSync(
    'npx',
    ['eas-cli', 'build:list', '--platform', 'android', '--profile', 'preview', '--status', 'finished',
      '--limit', '1', '--json', '--non-interactive'],
    { encoding: 'utf8', shell: isWin },
  )
  if (r.status !== 0) fail(`eas build:list failed (are you logged in? run "npx eas-cli login"):\n${r.stderr}`)
  let build
  try {
    build = JSON.parse(r.stdout)[0]
  } catch {
    fail(`Could not read eas build:list output:\n${r.stdout}`)
  }
  const url = build?.artifacts?.applicationArchiveUrl ?? build?.artifacts?.buildUrl
  if (!url) fail('No finished preview build found. Build one with: npx eas-cli build -p android --profile preview')
  log(`Build ${build.id} (${build.createdAt ?? 'unknown date'})`)
  return { id: build.id, url }
}

async function download(url, id) {
  const dir = join(tmpdir(), 'parkapp-admin-apks')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `${id}.apk`)
  if (existsSync(file)) {
    log('Using the APK downloaded earlier.')
    return file
  }
  log('Downloading the APK…')
  const res = await fetch(url)
  if (!res.ok || !res.body) fail(`Download failed: HTTP ${res.status}`)
  const partial = `${file}.part`
  await pipeline(Readable.fromWeb(res.body), createWriteStream(partial))
  const { renameSync } = await import('node:fs')
  renameSync(partial, file)
  return file
}

function install(serial, apk) {
  log('Installing…')
  let r = adb('-s', serial, 'install', '-r', apk)
  if (!r.ok && r.out.includes('INSTALL_FAILED_UPDATE_INCOMPATIBLE')) {
    if (!flag('reinstall')) {
      fail('The app on the emulator was signed with a different key, so it can\'t be updated.\n' +
        '  Run again with --reinstall to uninstall it first (this clears the app\'s data):\n' +
        '  npm run emulator:latest -- --reinstall')
    }
    log('Signature mismatch — uninstalling the old app (its data is cleared)…')
    adb('-s', serial, 'uninstall', PACKAGE)
    r = adb('-s', serial, 'install', apk)
  }
  if (!r.ok) fail(`Install failed:\n${r.out}`)
  log('Installed.')
}

// ─── Main ────────────────────────────────────────────────────────────────────

const serial = await ensureEmulator()

if (flag('latest')) {
  const { id, url } = latestApkUrl()
  install(serial, await download(url, id))
}

if (adb('-s', serial, 'shell', 'pm', 'path', PACKAGE).out.startsWith('package:')) {
  adb('-s', serial, 'shell', 'monkey', '-p', PACKAGE, '-c', 'android.intent.category.LAUNCHER', '1')
  log('Opened ParkAppAdmin.')
} else {
  log('ParkAppAdmin is not installed on this emulator yet. Run: npm run emulator:latest')
}
