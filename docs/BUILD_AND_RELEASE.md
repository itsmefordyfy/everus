# Running and releasing Everus

The same setup as Pawfetti, CarMind, Ulamin, Bubblie and Everus AI: development builds run locally, and releases are
built on this Mac: `npm run release:android` for Google Play, `npm run release:ios` for App Store
Connect (EAS works too, see the end).

## Running the app on the iPhone 18 Pro

```bash
npm install
npm run ios        # builds the iOS development build on the iPhone 18 Pro simulator, starts Metro
npm run android    # the same for the Android emulator or a connected phone
```

After the first build, `npx expo start` is enough to work on JavaScript: open the installed
development build and it connects to Metro. Once the app uses native modules Expo Go doesn't
bundle, always use the development build.

**Changed native config** (app.json, a config plugin, icons, splash, fonts): `ios/` and `android/`
are generated (CNG) and gitignored, and `expo run:*` reuses an existing folder without re-applying
app.json. Regenerate first:

```bash
npx expo prebuild --platform ios --no-install      # or --platform android
npm run ios
```

**Release-like builds** (no dev tools, minified, as users get it):

```bash
npm run ios:prod
npm run android:prod
```

Never run two native builds at once (this app's or another of the owner's apps): Xcode's
DerivedData gets corrupted. If it happens, delete `~/Library/Developer/Xcode/DerivedData/everus-*`.

## Before any release

```bash
npm run check        # lint, typecheck
npx expo-doctor
```

## Android: Google Play

### One-time setup

1. The upload key lives outside the repo at `~/keys/everus-upload.keystore` (alias `everus`).
   **Back up the keystore and its password**: a lost upload key has to be reset through Play
   support.

   ```bash
   mkdir -p ~/keys
   keytool -genkeypair -v -storetype PKCS12 -keystore ~/keys/everus-upload.keystore \
     -alias everus -keyalg RSA -keysize 2048 -validity 10000
   ```

2. Its path, alias and passwords go in `~/.gradle/gradle.properties` (never in the repo; the prefix
   is the app's slug in capitals):

   ```properties
   EVERUS_UPLOAD_STORE_FILE=/Users/<you>/keys/everus-upload.keystore
   EVERUS_UPLOAD_KEY_ALIAS=everus
   EVERUS_UPLOAD_STORE_PASSWORD=...
   EVERUS_UPLOAD_KEY_PASSWORD=...
   ```

   `plugins/with-release-signing.js` signs release builds with it; without these lines, release
   builds keep the template's debug signing (and Play rejects them).

3. In Play Console, create the app with package `com.fordytechsolutions.everus` and let Google
   manage the app signing key (Play App Signing); this key only uploads.

### Each release

```bash
npm run release:android            # same version, versionCode +1: 1.0 (3) → 1.0 (4)
npm run release:android -- minor   # 1.0 → 1.1, versionCode +1
npm run release:android -- major   # 1.4 → 2.0, versionCode +1
npm run release:android -- --apk   # also an installable APK for direct testing
```

It bumps the version in app.json, regenerates `android/`, and builds a signed, minified bundle
(R8, through expo-build-properties; `plugins/with-gradle-memory.js` gives Gradle the heap R8
needs). If the build fails, app.json goes back, so no versionCode is skipped. Then:

1. Upload `android/app/build/outputs/bundle/release/app-release.aab` in Play Console → Test and
   release (internal testing first, then production). With `--apk`, the APK is at
   `android/app/build/outputs/apk/release/app-release.apk` (`adb install` it on any phone).
2. Commit the version: `git commit -am "Release Android 1.0 (2)"`.

## iOS: App Store

### On this Mac

One-time setup: sign in to Xcode with the developer account (Xcode → Settings → Accounts, team
`M225MU29H3`), and create the app in App Store Connect with bundle ID
`com.fordytechsolutions.everus`. Signing is automatic.

```bash
npm run release:ios                  # same version, build number +1: 1.0 (3) → 1.0 (4)
npm run release:ios -- minor         # 1.0 → 1.1, build number +1
npm run release:ios -- major         # 1.4 → 2.0, build number +1
npm run release:ios -- --no-upload   # archive only, opens it in Xcode's Organizer
npm run release:ios -- --dry-run     # shows the next version, changes nothing
```

It bumps the version and `ios.buildNumber` in app.json, regenerates `ios/` with pods, archives (it
shows up in Xcode's Organizer) and uploads to App Store Connect. The first release keeps the
version and uses build 1. Versions are two-part (major.minor); every upload can share one until
it's live on the App Store, where Apple closes it, so the next update needs `minor` (or `major`).
If the archive fails, app.json goes back; if only the upload fails, the archive opens in the
Organizer to upload by hand (Distribute App → App Store Connect). Then commit the version:
`git commit -am "Release iOS 1.0 (2)"`.

It refuses to start while another iOS build or `pod install` runs: two at once corrupt the Pods
cache and DerivedData.

### Through EAS (no local signing setup)

```bash
npx eas-cli@latest init                                         # once: links the project to EAS
npx eas-cli@latest build --platform ios --profile production    # signs and builds in the cloud
npx eas-cli@latest submit --platform ios                        # uploads to App Store Connect
```

EAS keeps the iOS build number itself (`appVersionSource: remote`, `autoIncrement`). Bump
`expo.version` in app.json for a new App Store version.

## Environment variables

`EXPO_PUBLIC_*` values (bundled into the app, not secret) go in `.env.local` for development and
`.env.production.local` for local release builds; server-only secrets (for Expo API routes) in
`.env`. All three are gitignored. For EAS builds, set them in EAS:
`npx eas-cli@latest env:create --environment production --name NAME --visibility secret`.

## Quick reference: npm scripts

| Script | What it does |
|---|---|
| `npm run ios` / `npm run android` | Development build on the iPhone 18 Pro simulator / Android emulator, starts Metro |
| `npm run ios:prod` / `npm run android:prod` | Release-like local build (no dev tools, minified) |
| `npm run ios:watch` | Regenerates `ios/` with the Apple Watch targets (`EVERUS_WATCH=1`), then the iPhone development build |
| `npm run prebuild:ios` / `npm run prebuild:android` | Regenerates `ios/` or `android/` from app.json after a native config change |
| `npm run check` | Lint and typecheck (and tests, once Jest is set up) |
| `npm run doctor` | `expo-doctor` |
| `npm run release:ios` | Archive and upload to App Store Connect (phone app only); add `-- minor` / `-- major` |
| `npm run release:ios:watch` | The same with the Apple Watch app included |

**Update 2026-11-21 (owner's request):** plain `npm run release:ios` now sets `EVERUS_WATCH=1` itself too, so the Watch targets are always included (`release:ios:watch` stays as an alias); `npm run release:ios -- --no-watch` leaves them out.
| `npm run release:android` / `npm run release:android:apk` | Signed .aab for Play Console (the second also builds an APK) |


## Apple Watch app

The Watch app is built (2026-11-23): `targets/watch` (the app), `targets/watch-widget` (the complication) and
`modules/everus-watch` (the phone's end of WatchConnectivity); what it does is in `CLAUDE.md`. `app.config.js` adds
`@bacons/apple-targets` only when `EVERUS_WATCH=1` is set at prebuild, and `npm run release:ios` sets it itself.
**Now that `targets/` exists, a plain `npm run release:ios` includes the Watch and fails at signing until the App IDs
below exist; until then use `npm run release:ios -- --no-watch`.**

1. **Apple Developer → Identifiers:** register `com.fordytechsolutions.everus.watchkitapp` and
   `com.fordytechsolutions.everus.watchkitapp.widget`, and give both the App Group `group.com.fordytechsolutions.everus`.
2. **Development:** `npm run ios:watch`.
3. **Release:** `npm run release:ios` (the script runs `prebuild --clean`, with the Watch flag set).
