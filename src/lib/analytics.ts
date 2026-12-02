import { useEffect, useRef, type RefObject } from 'react';

/**
 * Visitor stats go to Umami Cloud (cookie-free). Only page views and the events below are sent:
 * never anything from someone's listening history.
 * The website ID comes from the Umami dashboard (Settings > Websites > Edit). It is public: it shows in the page anyway.
 */
const UMAMI_WEBSITE_ID: string = import.meta.env.VITE_UMAMI_WEBSITE_ID || 'f9e01f96-08aa-42bf-a866-d3012a353f5a';
const UMAMI_SCRIPT = 'https://cloud.umami.is/script.js';
/** Only the live site is counted, not local copies. */
const LIVE_HOST = 'teddybknox.github.io';

type EventData = Record<string, string | number | boolean>;
type Umami = { track: (name: string, data?: EventData) => void };
declare global {
  interface Window {
    umami?: Umami;
  }
}

const enabled = () => !!UMAMI_WEBSITE_ID && typeof window !== 'undefined' && window.location.hostname === LIVE_HOST;
const pending: [string, EventData | undefined][] = [];

/** Adds the Umami script once. It records the page view itself. */
export function initAnalytics() {
  if (!enabled() || document.getElementById('umami-script')) return;
  const s = document.createElement('script');
  s.id = 'umami-script';
  s.defer = true;
  s.src = UMAMI_SCRIPT;
  s.dataset.websiteId = UMAMI_WEBSITE_ID;
  s.dataset.domains = LIVE_HOST;
  s.onload = () => {
    for (const [name, data] of pending.splice(0)) window.umami?.track(name, data);
  };
  document.head.appendChild(s);
}

/** Records a custom event. Quietly does nothing when analytics is off or blocked. */
export function track(name: string, data?: EventData) {
  if (!enabled()) return;
  if (window.umami) window.umami.track(name, data);
  else if (pending.length < 50) pending.push([name, data]);
}

/** Groups seconds into the ranges shown in the dashboard. */
export function timeRange(seconds: number): string {
  if (seconds < 10) return '0–10s';
  if (seconds < 30) return '10–30s';
  if (seconds < 60) return '30s–1m';
  if (seconds < 180) return '1–3m';
  if (seconds < 600) return '3–10m';
  return '10m+';
}

/** Shorter stays than this aren't recorded (scrolling past a panel). */
const MIN_SECONDS = 3;
/** A tab left open on one panel shouldn't count for hours. */
const MAX_SECONDS = 30 * 60;

/**
 * Times how long a section is on screen while the tab is in front, and sends one
 * "Section time" event when the person moves away (tab hidden, page closed, or the section goes away).
 */
export function useSectionTime(ref: RefObject<HTMLElement | null>, section: string) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled() || typeof IntersectionObserver === 'undefined') return;
    const label = section;
    let onScreen = false;
    let since = 0;
    let total = 0;
    const visible = () => document.visibilityState === 'visible';
    const start = () => {
      if (onScreen && visible() && !since) since = performance.now();
    };
    const stop = () => {
      if (since) total += performance.now() - since;
      since = 0;
    };
    const flush = () => {
      stop();
      const seconds = Math.min(MAX_SECONDS, Math.round(total / 1000));
      total = 0;
      if (seconds >= MIN_SECONDS) track('Section time', { section: label, seconds, range: timeRange(seconds) });
      start();
    };
    // On screen = at least half of it showing, or it fills at least half the screen (tall panels).
    const io = new IntersectionObserver(
      ([e]) => {
        stop();
        const h = e.intersectionRect.height;
        onScreen = e.isIntersecting && (e.intersectionRatio >= 0.5 || h >= window.innerHeight * 0.5);
        start();
      },
      { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] },
    );
    io.observe(el);
    const onVisibility = () => (visible() ? start() : flush());
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [ref, section]);
}

/** Sends an event when a setting changes (not for its starting value). */
export function useTrackChange(name: string, value: string) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    track(name, { value });
  }, [name, value]);
}
