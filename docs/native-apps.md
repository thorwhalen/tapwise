# The Android and iPhone apps

Both apps wrap the same web build (`npm run build:native`, which drops the service worker and the web-only content policy) with Capacitor. The native projects are in `android/` and `ios/`.

## Android

`.github/workflows/android.yml` builds a debug-signed APK on every push to `main` and attaches it as `tapwise.apk` to the GitHub release named after `package.json`'s version (a new release when the version changes). The web app's "Get the app" section links to `releases/latest/download/tapwise.apk`.

A debug-signed APK installs fine by hand, but each CI run signs with a fresh debug key, so a new APK may need the old one uninstalled first. For updates in place and for Google Play, add a release keystore as repository secrets and sign `assembleRelease` with it.

Locally (needs Android Studio): `npm run build:native && npx cap sync android && npx cap open android`.

## iPhone

`.github/workflows/ios.yml` checks that the app builds for the simulator. Installing on a real iPhone needs an Apple Developer account:

1. Join the Apple Developer Program and create an App ID for `app.tapwise` (or change `appId` in `capacitor.config.ts` before the first upload: it cannot change afterwards).
2. Create the app in App Store Connect, then archive and upload from Xcode (`npx cap open ios`) or add signing to CI.
3. Invite testers in TestFlight. Then set the repository variable `TESTFLIGHT_URL` to the public TestFlight link: the next Pages build shows an "Install the test version (TestFlight)" button on the home page.

Until then, iPhone users add the web app to their home screen from Safari (Share, then "Add to Home Screen"); it works offline like an app.
