// Minimal hash router: works on any static host and under a repository
// subpath without server-side rewrites. Routes look like #/shop?gender=women.
import { useEffect, useState } from 'react';

export interface Route { path: string; parts: string[]; query: URLSearchParams }

export function parse(hash = location.hash): Route {
  const raw = hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = raw.split('?');
  const clean = '/' + path.split('/').filter(Boolean).join('/');
  return { path: clean, parts: clean.split('/').filter(Boolean), query: new URLSearchParams(qs) };
}

export function useRoute() {
  const [r, setR] = useState(parse);
  useEffect(() => {
    const on = () => {
      setR(parse());
      if (!location.hash.includes('#top')) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return r;
}

export const href = (path: string, q?: Record<string, string | undefined>) => {
  const qs = q ? new URLSearchParams(Object.entries(q).filter(([, v]) => v != null) as [string, string][]).toString() : '';
  return `#${path}${qs ? '?' + qs : ''}`;
};
export const go = (path: string, q?: Record<string, string | undefined>) => { location.hash = href(path, q); };
