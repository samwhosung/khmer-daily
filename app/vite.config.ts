/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { brotliCompressSync, gzipSync } from 'node:zlib'
import { devContent } from './dev/content.ts'

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// The public repository, for src/web/lib/app.ts. Without a "repository" in the package.json above app/ nothing links to one.
process.env.VITE_REPO ??= (JSON.parse(readFileSync(r('../package.json'), 'utf8')) as { repository?: string }).repository ?? ''

/** Which client build a device runs, day first: "1223-2fa365e" (in anonymous stats, feedback and the admin page). */
function buildId(): string {
  try {
    return execSync('git show -s --abbrev=7 --date=format:%m%d --format=%cd-%h HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

/**
 * The stylesheet behind the start screen instead of in <head>, where the browser shows nothing until it's there:
 * the words in index.html have their own style and don't wait for it. Behind their script too: a script waits for
 * every stylesheet before it.
 */
const stylesAfterHello = {
  name: 'styles-after-hello',
  transformIndexHtml: {
    order: 'post' as const,
    handler(html: string) {
      const links = html.match(/<link rel="stylesheet"[^>]*>/g) ?? []
      return links.reduce((h, link) => h.replace(link, ''), html).replace('<!-- styles -->', () => links.join('\n    '))
    },
  },
}

/** The code packed once, and as small as it gets: the server is small, and would pack it again for every new phone (Caddy's `precompressed` in deploy/provision.sh). */
const packedCode = {
  name: 'packed-code',
  apply: 'build' as const,
  writeBundle({ dir = '' }: { dir?: string }, files: Record<string, unknown>) {
    for (const file of Object.keys(files).filter((f) => /^assets\/.+\.(js|css)$/.test(f))) {
      const code = readFileSync(`${dir}/${file}`)
      writeFileSync(`${dir}/${file}.br`, brotliCompressSync(code))
      writeFileSync(`${dir}/${file}.gz`, gzipSync(code, { level: 9 }))
    }
  },
}

export default defineConfig({
  define: { __APP_BUILD__: JSON.stringify(buildId()) },
  plugins: [
    react(),
    tailwindcss(),
    stylesAfterHello,
    packedCode,
    devContent(),
    VitePWA({
      // components/settings/UpdatePrompt.tsx registers the worker and offers the reload.
      registerType: 'prompt',
      includeAssets: ['favicon.svg'],
      includeManifestIcons: false, // no screen shows them; the phone gets its own when he installs the app
      manifest: {
        id: '/',
        name: 'Say Khmer',
        short_name: 'Say Khmer',
        description: 'Everyday spoken Khmer, a few minutes a day.',
        lang: 'en',
        categories: ['education'],
        theme_color: '#fbf8f3',
        background_color: '#fbf8f3',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
        shortcuts: [
          { name: 'Study now', short_name: 'Study', url: '/study', icons: [{ src: 'shortcut-study.png', sizes: '96x96', type: 'image/png' }] },
          { name: 'Phrasebook', short_name: 'Phrases', url: '/phrases', icons: [{ src: 'shortcut-phrases.png', sizes: '96x96', type: 'image/png' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
        // .txt: licenses.txt. files: the books and tables (server/files.ts). khmer and english: the pages for everybody (server/pages.ts); Facebook hangs ?fbclid= on them.
        navigateFallbackDenylist: [/^\/api\//, /^\/content\//, /^\/healthz/, /\.txt$/, /^\/files\//, /^\/(khmer|english)(?![\w-])/i, /^\/sitemap\.xml/],
        runtimeCaching: [
          {
            // lib/content.ts and lib/art.ts keep the offline copy in IndexedDB. A copy cached here would answer
            // first and leave the app a deck behind after every content deploy.
            urlPattern: ({ url }) => /^\/content\/(deck|art)(-[a-z]+)?\.json$/.test(url.pathname), // every course's deck and drawings
            handler: 'NetworkOnly',
          },
          {
            // No expiration: lib/audio.ts downloadAllAudio() fills this same cache for offline use.
            // Range support lets <audio> seek within a cached full response.
            urlPattern: ({ url }) => url.pathname.startsWith('/content/audio/'),
            handler: 'CacheFirst',
            options: { cacheName: 'kd-audio', cacheableResponse: { statuses: [200] }, rangeRequests: true },
          },
          { urlPattern: ({ url }) => url.pathname.startsWith('/api/'), handler: 'NetworkOnly' },
        ],
      },
    }),
  ],
  resolve: { alias: { '@shared': r('./src/shared'), '@web': r('./src/web') } },
  server: {
    // A build writes all of them anew, and each would be a line in the window of npm start; dev/content.ts reloads the page.
    watch: { ignored: [r('./content/pages/**'), r('./content/pages.new/**')] },
    port: Number(process.env.WEB_PORT ?? 5173),
    // The host stays the one in the address bar: the web pages go by it, en. or not.
    proxy: Object.fromEntries(
      ['/api', '/content', '/files', '/healthz', '/khmer', '/english'].map((path) => [path, { target: `http://127.0.0.1:${process.env.PORT ?? 8787}`, changeOrigin: false }]),
    ),
  },
  // licenses.txt: the notices of the libraries in the app, which their licenses ask for (linked on /about).
  // target: iPhones from iOS 15.4 and Chrome from 99. Vite's own starts at 16.4, and Safari before that skips the short screens' rules
  // (height <= 740px written the new way).
  build: { outDir: 'dist/web', emptyOutDir: true, target: ['chrome99', 'safari15.4'], license: { fileName: 'licenses.txt' } },
  // Unit tests only; tests/e2e/*.spec.ts are Playwright's (npm run e2e).
  test: {
    include: ['tests/{server,web}/**/*.test.ts'],
    globalSetup: 'tests/decks.ts',
    execArgv: ['--experimental-sqlite'], // for Node 23; newer ones don't mind it
    testTimeout: 20_000, // a slow or busy computer is no mistake
  },
})
