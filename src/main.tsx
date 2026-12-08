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

const standalone =
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

render(
  <App store={localStore()} userAgent={navigator.userAgent} installed={CONFIG.native || standalone} />,
  document.getElementById('app')!,
);

if (!CONFIG.native && import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* offline use is a bonus: the app works without it */
    });
  });
}
