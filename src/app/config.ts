/**
 * Values fixed at build time (see `define` in vite.config.ts): nothing here is typed into the code,
 * so a fork or a new owner gets correct links by building in their own repository.
 */
declare const __APP_VERSION__: string;
declare const __REPO_URL__: string;
declare const __TESTFLIGHT_URL__: string;
declare const __ANDROID_APK_URL__: string;
declare const __NATIVE_BUILD__: boolean;

export const CONFIG = Object.freeze({
  version: __APP_VERSION__,
  repoUrl: __REPO_URL__,
  /** empty until an iPhone test build is published; the TestFlight button stays hidden until then */
  testflightUrl: __TESTFLIGHT_URL__,
  androidApkUrl: __ANDROID_APK_URL__,
  /** true inside the Android and iPhone apps */
  native: __NATIVE_BUILD__,
});
