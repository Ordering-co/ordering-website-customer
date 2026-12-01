import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { build } from 'vite'
import { localMarketplaceConfig } from '../../scripts/marketplace/local-config-plugin.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

/**
 * Bundles a fixture (`e2e/design/fixture.jsx` by default) as the app builds it (same aliases, JSX in
 * `src/**.js`, the one Tailwind sheet through its Vite plugin) and returns its
 * script and its CSS as strings, written nowhere: the spec puts both in the page.
 */
export const bundleFixture = async (entry = 'e2e/design/fixture.jsx') => {
  const result = await build({
    root: ROOT,
    configFile: false,
    logLevel: 'error',
    plugins: [localMarketplaceConfig(), react(), tailwindcss()],
    resolve: {
      dedupe: ['react', 'react-dom', 'scheduler'],
      alias: [
        { find: /^~components\//, replacement: path.join(ROOT, 'src/@/components/src') + '/' },
        { find: /^~components$/, replacement: path.join(ROOT, 'src/@/components/src') },
        { find: /^~ui\//, replacement: path.join(ROOT, 'src/ui') + '/' },
        { find: /^~ui$/, replacement: path.join(ROOT, 'src/ui') },
        { find: /^~ui-icon$/, replacement: path.join(ROOT, 'src/ui/src/components/Icon') },
        { find: /^~\//, replacement: path.join(ROOT, 'src') + '/' }
      ]
    },
    esbuild: { loader: 'jsx', include: /(src|e2e)\/.*\.jsx?$/, exclude: [] },
    define: {
      global: 'globalThis',
      'process.env': {},
      'process.env.NODE_ENV': JSON.stringify('production')
    },
    build: {
      write: false,
      minify: false,
      cssCodeSplit: false,
      lib: { entry: path.join(ROOT, entry), formats: ['iife'], name: 'DesignFixture', fileName: 'fixture' }
    }
  })
  const [{ output }] = [result].flat()
  const script = output.find((file) => file.type === 'chunk')
  const style = output.find((file) => file.fileName.endsWith('.css'))
  if (!script || !style) throw new Error(`the fixture bundle has no ${script ? 'CSS' : 'script'}: ${output.map((file) => file.fileName).join(', ')}`)
  return { js: script.code, css: String(style.source) }
}
