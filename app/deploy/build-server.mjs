// Bundles the server and all its dependencies into dist/server/index.mjs, so a host
// needs only Node 24 (no node_modules). Run via `npm run build:server`. Left unminified and
// without a source map: stack traces stay readable and nothing extra sits in memory.
import { build } from 'esbuild'

await build({
  entryPoints: ['src/server/index.ts'],
  outfile: 'dist/server/index.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  legalComments: 'none',
  logLevel: 'info',
})
