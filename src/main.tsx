/**
 * Start tapwise: styles, the store, the app, and (on the web) the offline service worker.
 */
import { render } from 'preact';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/800.css';
import './theme.css';
import './styles.css';
import { App } from './app/App';
import { CONFIG } from './app/config';
import { localStore } from './store/kv';
import { builtInCatalogue } from './lessons/catalogue';
import { SYSTEM_BACK_EVENT } from './app/Practice';

const standalone =
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

render(
  <App catalogue={builtInCatalogue()} store={localStore()} userAgent={navigator.userAgent} installed={CONFIG.native || standalone} />,
  document.getElementById('app')!,
);

if (!CONFIG.native && import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* offline use is a bonus: the app works without it */
    });
  });
}

// In the native app shells, the phone's own Back button: first the practice phone (a lesson
// handles the event), else the app's previous screen, else leave the app.
if (CONFIG.native) {
  import('@capacitor/app')
    .then(({ App: NativeApp }) =>
      NativeApp.addListener('backButton', ({ canGoBack }) => {
        const handled = !window.dispatchEvent(new Event(SYSTEM_BACK_EVENT, { cancelable: true }));
        if (handled) return;
        if (canGoBack) history.back();
        else void NativeApp.exitApp();
      }),
    )
    .catch(() => {
      /* without the plugin, the shell's default Back applies */
    });
}
