# Café Hopping — کافه‌گردی

A portrait color-sort game. The playable vertical slice ships the first Tehran café, loading screen, splash, lobby, and animated first level.

## Project layout

- `apps/client` — React game. Next.js serves the web project, including the existing Color Sort API and stage editor. Vite builds the playable Café Hopping client for Android without a server.
- `apps/mobile` — Capacitor Android project with a Persian and an English build flavor.
- `scripts/release-version.mjs` — release version and Android versionCode calculation.
- `main` — integration and signed releases. `Iranian-store` — work for Iranian storefronts.

## Android download

[Download the signed APKs](https://github.com/Jolly-Panda-Works/cafe-hopping/releases/latest).

| Edition | APK suffix | Application ID |
|---|---|---|
| کافه‌گردی (Persian) | `-Android-fa.apk` | `com.jollypanda.cafe_hopping` |
| Café Hopping (English) | `-Android-en.apk` | `com.jollypanda.cafe_hopping.en` |

Both apps can be installed together. The Persian edition keeps the original application ID and signing certificate so it can update the first published APK.

## Run locally

Requires Node.js 22.13 or newer. For Android builds, use JDK 21 and Android SDK 36.

```sh
npm ci
npm run dev
npm run typecheck
```

`npm run build:web` creates the standalone game in `apps/client/dist`. `npm run android:sync` builds and synchronizes it into the committed Android shell. For a local Android test build, run `gradlew.bat :app:assembleDebug` on Windows or `./gradlew :app:assembleDebug` on Linux from `apps/mobile/android`.

## Main releases

Every push to `main` queues one Android release. The first release is `v0.1.0`. After that, a conventional commit with `!` or a `BREAKING CHANGE:` footer increments the major version, a `feat:` commit increments the minor version, and other commits increment the patch version. The Git tag, GitHub Release, APK versionName, and monotonically increasing Android versionCode refer to the same build. The release includes both signed APKs and their SHA-256 checksums.

The workflow can also be started manually from the Actions tab on `main` if an initial push event was missed.

The repository uses Actions secrets `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD`. Keep the original PKCS#12 key and its password backed up securely outside the repository. An update requires the same application ID, the same certificate, and a higher version code. The workflow verifies the APK against the expected public certificate before it publishes.
