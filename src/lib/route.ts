import { useEffect, useState } from 'react';

/**
 * Two pages share one bundle: the landing page at <base>/ and the dashboard at <base>/app/.
 * Separate URLs let the visitor stats tell them apart. GitHub Pages serves a copy of index.html
 * at app/index.html (see vite.config.ts), so /app/ also works when loaded directly or refreshed.
 */
export type Route = 'landing' | 'app';

const BASE = import.meta.env.BASE_URL; // e.g. "/spotify_stats/"
const PATHS: Record<Route, string> = { landing: BASE, app: `${BASE}app/` };
const EVENT = 'routechange';

export function currentRoute(): Route {
  const rest = window.location.pathname.startsWith(BASE) ? window.location.pathname.slice(BASE.length) : '';
  return /^app(\/|$)/.test(rest) ? 'app' : 'landing';
}

/** Moves to a page. `replace` swaps the current history entry instead of adding one. */
export function goTo(route: Route, replace = false) {
  if (currentRoute() === route) return;
  if (replace) window.history.replaceState(null, '', PATHS[route]);
  else window.history.pushState(null, '', PATHS[route]);
  window.scrollTo(0, 0);
  window.dispatchEvent(new Event(EVENT));
}

export function useRoute(): Route {
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    const update = () => setRoute(currentRoute());
    window.addEventListener('popstate', update);
    window.addEventListener(EVENT, update);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener(EVENT, update);
    };
  }, []);
  return route;
}

/** What the dashboard last showed, so /app can reopen it after a refresh. */
export type LastOpened = { kind: 'sample' } | { kind: 'saved'; id: string };
const KEY = 'last-opened';

export function writeLastOpened(v: LastOpened) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    // Storage blocked: /app just falls back to the landing page.
  }
}

export function readLastOpened(): LastOpened | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return v?.kind === 'sample' || (v?.kind === 'saved' && typeof v.id === 'string') ? v : null;
  } catch {
    return null;
  }
}
