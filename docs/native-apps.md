# The Android and iPhone apps

Both apps wrap the same web build (`npm run build:native`, which drops the service worker and the web-only content policy) with Capacitor. The native projects are in `android/` and `ios/`.

## Android

`.github/workflows/android.yml` builds a debug-signed APK on every push to `main` and attaches it as `tapwise.apk` to the GitHub release named after `package.json`'s version (a new release when the version changes). The web app's "Get the app" section links to `releases/latest/download/tapwise.apk`.

CI signs it with one stable debug key, kept base64-encoded in the `ANDROID_DEBUG_KEYSTORE_B64` repository secret, and sets `versionCode` to the run number and `versionName` to `package.json`'s version, so each new APK installs over the previous one and keeps the learner's progress. Without the secret (a fork, or after a transfer that drops secrets) each run makes a fresh key and an update needs the old app removed first: make a key with `keytool -genkeypair -keystore debug.keystore -storepass android -keypass android -alias androiddebugkey -keyalg RSA -validity 10000 -dname "CN=Android Debug,O=Android,C=US"` and store `base64 -i debug.keystore` as the secret. For Google Play, add a release keystore and sign `assembleRelease` with it.

The Android Back button is handled by `@capacitor/app`: inside a lesson it acts on the practice phone (like a back swipe); elsewhere it goes to the previous screen, then leaves the app.

Locally (needs Android Studio): `npm run build:native && npx cap sync android && npx cap open android`.

## iPhone

`.github/workflows/ios.yml` checks that the app builds for the simulator. Installing on a real iPhone needs an Apple Developer account:

1. Join the Apple Developer Program and create an App ID for `app.tapwise` (or change `appId` in `capacitor.config.ts` before the first upload: it cannot change afterwards).
2. Create the app in App Store Connect, then archive and upload from Xcode (`npx cap open ios`) or add signing to CI.
3. Invite testers in TestFlight. Then set the repository variable `TESTFLIGHT_URL` to the public TestFlight link: the next Pages build shows an "Install the test version (TestFlight)" button on the home page.

Until then, iPhone users add the web app to their home screen from Safari (Share, then "Add to Home Screen"); it works offline like an app.

## Native project notes

The Capacitor packages are pinned to one exact version, and that version must also exist as a tag of `ionic-team/capacitor-swift-pm`: `npx cap sync` writes it as an exact Swift package requirement, and npm sometimes publishes a version that has no Swift tag (8.3.8 had none). Before upgrading, check `git ls-remote --tags https://github.com/ionic-team/capacitor-swift-pm.git`.

`@capacitor/assets` rewrites `public/manifest.webmanifest` unless run with `--pwa false`; the web manifest's icons are `public/icon-*.png` (an e2e test checks they exist). The app id `app.tapwise` cannot change after the first store upload: a new owner should pick their own before publishing to a store.

## Moving the repository to a new owner

- The web address changes: GitHub Pages does not redirect after a transfer. Update the link in `README.md` and the `repository.url` in `package.json` (the home page's source link comes from the `GITHUB_REPOSITORY` CI variable on its own).
- Set Settings → Pages → Source to "GitHub Actions" if the first deploy fails.
- The commit history keeps the original author addresses; that is accepted, and later commits carry the new owner's.
- Secrets do not move with the repository: add `ANDROID_DEBUG_KEYSTORE_B64` again (see above; a new key means one reinstall for existing Android users), and the `TESTFLIGHT_URL` variable if used.

