// PATHS: the site normally lives at the root of its host. When it is previewed
// under a path (see SITE_BASE in astro.config.mjs), every internal address
// needs that path in front. `link` adds it; `bare` takes it off again.

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export function link(path: string): string {
  return path.startsWith('/') ? `${base}${path}` : path;
}

export function bare(path: string): string {
  return base && path.startsWith(base) ? path.slice(base.length) || '/' : path;
}
