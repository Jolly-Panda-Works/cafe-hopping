# Café Hopping — کافه‌گردی

A portrait color-sort game with eight Iranian cities, a level picker, 800 playable levels, and local progress saved separately for each language. The first 500 levels use the original layouts. The remaining 300 use deterministic color variants of those layouts.

## محل اسست‌های تبلیغاتی و بازی

مسیر اصلی فایل‌های تبلیغاتی و آرشیو سایر اسست‌ها روی سیستم استودیو

`F:\Jolly Panda Studio\- Documents\Cafe hopping`

- `Store/Screenshots` شامل هشت تصویر فارسی استور با ابعاد ۱۰۸۰×۱۹۲۰ است.
- `Store` آیکن PNG و پوسترهای عمودی و افقی را هم دارد. حجم هر فایل تصویری این پوشه کمتر از ۱٬۰۰۰٬۰۰۰ بایت است.
- `CafeGard-Store.zip` بستهٔ خروجی استور است. برای بارگذاری، تصاویر داخل آن را استفاده کنید.
- `Marketing/Masters` نسخه‌های اصلی PNG و `Marketing/Art` لوگو، کاراکترها و تصاویر تبلیغاتی را نگه می‌دارند.
- `Marketing/Archive` طرح‌های قدیمی و `Sources` رندرها و ویدئوهای مرجع را نگه می‌دارند.
- `Game` کپی اسست‌های بازی در زمان انتقال است. فایل‌های زمان اجرا و بیلد در مخزن باقی می‌مانند. این آرشیو محلی به‌صورت خودکار همگام نمی‌شود.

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

## Optional monetization

The rewarded-video and shop screens use the optional host interface `window.cafeHoppingServices`, defined in `apps/client/src/app/cafegard/services.ts`. Leave it undefined in builds without ads or billing. A video adds one extra glass per attempt only when its provider returns `earned`. The shop shows the provider's localized price and contents before the player confirms a purchase.

The indoor crowd ambience uses [Breviceps' Busy Room Ambience](https://freesound.org/people/Breviceps/sounds/457043/) (CC0).

## Main releases

Every push to `main` queues one Android release. The first release is `v0.1.0`. After that, a conventional commit with `!` or a `BREAKING CHANGE:` footer increments the major version, a `feat:` commit increments the minor version, and other commits increment the patch version. The Git tag, GitHub Release, APK versionName, and monotonically increasing Android versionCode refer to the same build. The release includes both signed APKs and their SHA-256 checksums.

The workflow can also be started manually from the Actions tab on `main` if an initial push event was missed.

The repository uses Actions secrets `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD`. Keep the original PKCS#12 key and its password backed up securely outside the repository. An update requires the same application ID, the same certificate, and a higher version code. The workflow verifies the APK against the expected public certificate before it publishes.
