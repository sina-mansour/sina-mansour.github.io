import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { cp } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// EXISTING FOLDERS: images/ and files/ sit at the top of the repository and
// keep the addresses they have always had (/images/..., /files/...). They are
// served as they are while developing and copied into the build.
const EXISTING_FOLDERS = ['images', 'files'];

const CONTENT_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
};

// PREVIEW UNDER A PATH: the site lives at the root of its host. To preview it
// behind a proxy that serves it under a path, set SITE_BASE to that path, for
// example SITE_BASE=/absproxy/4321 for code-server's port proxy. This works
// for a built copy (`npm run preview:proxy`), not for `npm run dev`, whose
// own scripts and styles are always requested from the root. A copy built
// this way is for looking at only: never publish it.
const base = (process.env.SITE_BASE || '/').replace(/(.)\/$/, '$1');
// Such a copy is built into its own folder, so that an ordinary build (which
// writes dist/) never changes what a running proxy preview is serving.
const outDir = base === '/' ? './dist' : './dist-proxy';

// FILE WATCHING: the folders of the earlier site are not part of this one, so
// the development server does not watch them. WATCH_POLL=1 checks for changes
// on a timer, for machines that have run out of file watchers.
const UNWATCHED = ['_site', '_sass', '_includes', '_layouts', '_pages', '_data', 'assets', 'images', 'files', 'dist', 'dist-proxy'];

function existingFolders() {
  let root;
  return {
    name: 'existing-folders',
    hooks: {
      'astro:config:done': ({ config }) => {
        root = fileURLToPath(config.root);
      },
      'astro:server:setup': ({ server }) => {
        server.middlewares.use((request, response, next) => {
          let address = decodeURIComponent((request.url || '').split('?')[0]);
          if (base !== '/' && address.startsWith(`${base}/`)) address = address.slice(base.length);
          const folder = address.split('/')[1];
          if (!EXISTING_FOLDERS.includes(folder)) return next();
          const file = path.join(root, path.normalize(address));
          if (!file.startsWith(path.join(root, folder)) || !existsSync(file) || !statSync(file).isFile()) {
            return next();
          }
          response.setHeader(
            'Content-Type',
            CONTENT_TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
          );
          createReadStream(file).pipe(response);
        });
      },
      'astro:build:done': async ({ dir }) => {
        for (const folder of EXISTING_FOLDERS) {
          await cp(path.join(root, folder), path.join(fileURLToPath(dir), folder), { recursive: true });
        }
      },
    },
  };
}

// FORWARDED ADDRESSES: pages that only send the visitor on (the earlier list
// pages, and any address named under `redirect_from` in an entry's front
// matter). They are built, but left out of the sitemap.
const forwarded = new Set(['/cv', '/publications', '/talks', '/teaching', '/resume', '/sitemap']);
for (const folder of ['_publications', '_talks']) {
  for (const file of readdirSync(folder, { recursive: true })) {
    if (!String(file).endsWith('.md')) continue;
    const frontMatter = readFileSync(path.join(folder, String(file)), 'utf8').split(/^---$/m)[1] || '';
    const list = frontMatter.match(/^redirect_from:\s*\n((?:\s+-\s+.*\n?)+)/m);
    if (!list) continue;
    for (const line of list[1].split('\n')) {
      const old = line.replace(/^\s+-\s+/, '').trim();
      if (old) forwarded.add(old.replace(/\/$/, ''));
    }
  }
}
const isEntry = (pathname) => /^\/(publication|talks|teaching)\/./.test(pathname);

export default defineConfig({
  site: 'https://sina-mansour.github.io',
  // 'preserve' keeps the addresses of the earlier site: a publication stays at
  // /publication/2026-04-14 and a tab lives at /research/.
  base,
  outDir,
  // Listen on the IPv4 loopback: Astro's default is the IPv6 one only, which
  // port proxies that connect over IPv4 cannot reach.
  server: { host: '127.0.0.1' },
  build: { format: 'preserve' },
  vite: {
    server: {
      watch: {
        ignored: UNWATCHED.map((folder) => `**/${folder}/**`),
        usePolling: process.env.WATCH_POLL === '1',
        interval: 600,
      },
    },
  },
  devToolbar: { enabled: false },
  integrations: [
    existingFolders(),
    sitemap({
      filter: (page) => !forwarded.has(new URL(page).pathname.replace(/\/$/, '')),
      serialize: (item) => {
        const address = new URL(item.url);
        if (!isEntry(address.pathname) && !address.pathname.endsWith('/')) address.pathname += '/';
        return { ...item, url: address.href };
      },
    }),
  ],
});
