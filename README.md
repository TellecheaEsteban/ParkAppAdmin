# ParkAppAdmin (React Native / Expo)

Admin/back-office companion app for ParkApp. Same stack as
[`ParkApp`](../ParkApp): Expo + React Native + TypeScript. See
[`AGENTS.md`](./AGENTS.md) for the project structure and conventions.

**This is setup only — there is no design yet.** `App.tsx` is a placeholder;
no screens, navigation, or API domain modules exist. Do not build UI until a
design is provided.

There are two ways to work on this project, same as ParkApp:

- [**Natively**](#running-natively) — install Node, the JDK and the Android
  SDK yourself.
- [**With Docker**](#running-with-docker) — no native installs required.
  **Recommended for new collaborators.**

---

## Environment variables

Both workflows read the same `.env` file:

```bash
cp .env.example .env
```

Then edit `.env`:

- `EXPO_PUBLIC_API_URL` — the admin backend base URL. `localhost` refers to
  the device/simulator itself, **not** your computer — use your machine's LAN
  IP (e.g. `http://192.168.0.15:3001/api`) when running on a physical device
  or an Android emulator.

`.env` is gitignored — every collaborator keeps their own.

---

## Running natively

### Prerequisites

- Node 22 (see `.mise.toml`)
- A JDK (17) and the Android SDK (platform 35, build-tools 35.0.0, NDK
  27.1.12297006) — easiest via Android Studio — for the Android build
- Xcode, for the iOS build (macOS only)

### Setup

```bash
npm install
npx expo prebuild        # generates android/ (and ios/) from app.json — these
                          # folders are gitignored, regenerate after cloning or
                          # after changing app.json's native config/plugins
```

> `app.json` has no `icon`/`adaptiveIcon`/`favicon` entries yet — no design has
> been provided, so the app currently builds with Expo's own default template
> icon. Add real assets under `assets/` and wire them back into `app.json`
> once a design exists (see `git log` on ParkApp's `app.json` for the shape).

### Develop

```bash
npx expo start            # Metro dev server; press i/a, or scan the QR with
                           # your own dev build (not Expo Go, once native
                           # modules are added)
npx expo run:android       # build + install + run a native dev build on a
                           # device/emulator (Android SDK required)
npx expo run:ios           # same, for iOS (macOS + Xcode required)
```

### Build an APK

```bash
cd android
./gradlew assembleDebug     # -> android/app/build/outputs/apk/debug/app-debug.apk
./gradlew assembleRelease   # -> android/app/build/outputs/apk/release/app-release.apk
./gradlew bundleRelease     # -> android/app/build/outputs/bundle/release/app-release.aab (Play Store)
```

Install a built APK on a connected device/emulator with:

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

#### Signing a release build

`assembleRelease`/`bundleRelease` need a signing key. If you don't have one
yet:

```bash
keytool -genkeypair -v -storetype PKCS12 \
  -keystore android/app/release.keystore \
  -alias parkappadmin -keyalg RSA -keysize 2048 -validity 10000
```

Then point `android/app/build.gradle`'s `signingConfigs.release` /
`buildTypes.release.signingConfig` at that keystore (via
`android/gradle.properties` or environment variables — never commit the
keystore or its passwords). Debug builds are signed automatically with the
Android debug key and need no setup.

### Build with EAS and test on the emulator

EAS builds the APK in the cloud with the `preview` profile in `eas.json`
(Render backend, Auth0). Auth0 and MapTiler values come from the EAS
`preview` environment variables on expo.dev, not from `.env`.

```bash
npx eas-cli build --platform android --profile preview   # build (10–20 min)
npm run emulator:latest   # start the emulator, install the latest preview build, open the app
npm run emulator          # just start the emulator and open the installed app
```

- Pick another emulator with `npm run emulator -- --avd <name>` or `EMULATOR_AVD=<name>`
  (default: the first one in Android Studio's Device Manager).
- If the app on the emulator was signed with a different key (e.g. installed
  with `npx expo run:android`), the install fails with a signature mismatch.
  `npm run emulator:latest -- --reinstall` uninstalls it first — this clears
  the app's data on the emulator.

---

## Running with Docker

Everything Node/JDK/Android-SDK-related lives inside the
`parkappadmin-native:dev` image built from [`docker/Dockerfile`](./docker/Dockerfile).
A collaborator only needs **Docker** and **Docker Compose** installed —
[`docker/Makefile`](./docker/Makefile) wraps the common commands.

> The image builds the JS/Android toolchain only — there is no Android
> emulator or GUI inside the container. Run the app on a physical device, or
> on an emulator/simulator running natively on your host.

### First-time setup

```bash
cd docker
make build       # builds the parkappadmin-native:dev image (Node 22, JDK 17,
                  # Android SDK platform 35 / build-tools 35.0.0 / NDK 27.1.12297006)
make prebuild     # generates android/ from app.json (first run, or after
                  # changing app.json's native config/plugins)
```

`make build`/`make prebuild` (and every other target) auto-create `.env`
from `.env.example` on first run if it doesn't exist yet — edit it
afterwards with your API URL.

### Build an APK

```bash
make apk-debug      # debug APK -> android/app/build/outputs/apk/debug/app-debug.apk
make apk-release    # release APK (needs a signing keystore, see above)
make aab            # release AAB for Play Store (needs a signing keystore)
```

Install it on a connected device with `adb` on the host (`adb install -r
android/app/build/outputs/apk/debug/app-debug.apk`) — `adb` isn't part of
the container since it talks to devices/emulators attached to the host.

### Develop (Metro dev server)

```bash
make up             # starts Metro on :8081, foreground (Ctrl+C to stop)
```

Open the dev build already installed on your device/emulator and connect it
to Metro:

- **Same Wi-Fi**: point it at your machine's LAN IP, port 8081 (set
  `REACT_NATIVE_PACKAGER_HOSTNAME=<your LAN IP>` before `make up` if
  auto-detection picks the wrong network interface).
- **USB**: run `adb reverse tcp:8081 tcp:8081` on the host so the device
  reaches the container's published port 8081 via `localhost`.
- **Linux hosts**: `docker/docker-compose.yml` publishes ports on the
  default bridge network, which works for both cases above. If you'd rather
  skip port mapping entirely, switch the `app` service to
  `network_mode: host` in the compose file.

### Other useful targets

```bash
make shell           # bash shell in the app container (debugging)
make android-shell    # bash shell in the android (build) container
make install          # (re)installs npm deps into the node_modules volume
make clean            # gradlew clean (keeps android/, clears build outputs)
make prune            # removes containers + the node_modules/gradle-cache volumes
```

`node_modules` and the Gradle cache live in named Docker volumes (not bind
mounts), so container installs don't collide with anything you may have
installed natively, and rebuilds after the first one are fast.

---

## Next steps

Once a design is available:

1. Add real app icons/splash assets to `assets/` and update `app.json`.
2. Port ParkApp's `src/theme.tsx` / `src/nav.tsx` / `src/components.tsx`
   patterns (or a design-appropriate equivalent) and build out `src/screens/`.
3. Write `ADMIN_API_ENDPOINTS.md` documenting the admin backend contract
   (mirroring ParkApp's `API_ENDPOINTS.md`), then add domain `src/api/*.api.ts`
   modules on top of `src/api/client.ts`.
4. Add `src/types/models.ts` for admin-specific domain types.
