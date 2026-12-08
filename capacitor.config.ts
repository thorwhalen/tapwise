// Native shells (Android, iOS) wrap the same web build. `npm run build:native` writes dist/
// with relative URLs and no service worker, then `npx cap sync` copies it into the shells.
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.tapwise',
  appName: 'tapwise',
  webDir: 'dist',
  android: { allowMixedContent: false },
  ios: { contentInset: 'never' },
};

export default config;
