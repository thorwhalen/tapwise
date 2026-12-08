/**
 * The app's three places live in the URL hash, so Back, reload and a shared link all work, also
 * from a file or a sub-path: `#/`, `#/lesson/<id>`, `#/settings`.
 *
 * Going somewhere pushes a history entry; Stop goes back when the entry below is ours, and
 * otherwise replaces, so Back never leaves the app by surprise.
 */
import { useEffect, useState } from 'preact/hooks';

export type Route = { name: 'home' } | { name: 'lesson'; id: string } | { name: 'settings' };

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'lesson' && parts[1]) return { name: 'lesson', id: decodeURIComponent(parts[1]) };
  if (parts[0] === 'settings') return { name: 'settings' };
  return { name: 'home' };
}

export function formatRoute(route: Route): string {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'settings':
      return '#/settings';
    case 'lesson':
      return `#/lesson/${encodeURIComponent(route.id)}`;
  }
}

const IN_APP = 'tapwise';

export function navigate(route: Route, { replace = false }: { replace?: boolean } = {}): void {
  const url = formatRoute(route);
  if (url === location.hash) return;
  if (replace) history.replaceState({ from: history.state?.from ?? null }, '', url);
  else history.pushState({ from: IN_APP }, '', url);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  window.scrollTo(0, 0);
}

/** Leave a place for its parent: Back when we came from inside the app, else replace. */
export function leaveTo(parent: Route): void {
  if (history.state?.from === IN_APP) history.back();
  else navigate(parent, { replace: true });
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    const update = () => setRoute(parseRoute(location.hash));
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
    };
  }, []);
  return route;
}
