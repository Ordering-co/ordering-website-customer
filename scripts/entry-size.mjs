#!/usr/bin/env node
// The gzip sizes of the app's entry chunk and local stylesheets linked in index.html, and of the largest home
// page a site downloads (see `homeSizes`), compared independently against a baseline kept in the repo,
// so a change that drags a big module into the entry (the whole icon
// registry through one `Icon` import) fails the check instead of landing quietly.
//
//   pnpm build && node scripts/entry-size.mjs            compare (default: fail above +1 kB)
//   node scripts/entry-size.mjs --update                 write the baseline from the current build
//   node scripts/entry-size.mjs --max-increase 2048      another threshold, in bytes
//   node scripts/entry-size.mjs --dist <dir>             another build directory (default: dist)
//   node scripts/entry-size.mjs --measure-only --dist <dir>  print JS and CSS sizes (and the home's, when the build has the page) for any build
//
// This script measures the build in `<dist>` against scripts/entry-size.baseline.json,
// that is, against the build of the branch that last ran `--update`, NOT against
// main: the +1 kB limit protects from growing past the branch's own number. What
// keeps the baseline from rising past main is `pnpm design:ratchet`
// (scripts/design/baseline-ratchet.mjs, in CI). Update the baseline, in the PR
// that grows the entry on purpose, with `--update`, and say why in the PR. The
// difference between main and the first branch with the design system, and what
// explains it, is in docs/design-system/guards.md. Its gzip is zlib's default
// level, as Vite prints it.
//
// Run `--update` with the Node of NODE_VERSION.txt (24, the one CI uses): the gzip of the same file is
// about 800 bytes smaller under Node 26, so a baseline written there leaves CI almost no margin.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const BASELINE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'entry-size.baseline.json')
const DEFAULT_MAX_INCREASE = 1024
const MAP_ARTWORK = 'src/ui/src/components/Header/address-map-illustration.svg'

const argument = (name) => {
  const index = process.argv.indexOf(name)
  return index === -1 ? undefined : process.argv[index + 1]
}

/** The entry chunk of a build: the file of the `<script type="module" src>` of its index.html. */
export const entryOf = (distDir) => {
  const html = readFileSync(path.join(distDir, 'index.html'), 'utf8')
  const tag = html.match(/<script\b[^>]*\btype="module"[^>]*>/)?.[0]
  const src = tag?.match(/\bsrc="([^"]+)"/)?.[1]
  if (!src) throw new Error(`no module script in ${path.join(distDir, 'index.html')}: is it a build?`)
  return path.join(distDir, src.replace(/^\//, ''))
}

export const entryGzipBytes = (distDir) => gzipSync(readFileSync(entryOf(distDir))).length

/** Sum the individually compressed local stylesheets loaded by index.html. */
export const entryCssGzipBytes = (distDir) => {
  const html = readFileSync(path.join(distDir, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '')
  const sheets = new Set()
  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
    const attributes = Object.fromEntries(
      Array.from(tag.matchAll(/\s([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g),
        ([, name, doubleQuoted, singleQuoted, unquoted]) => [name.toLowerCase(), doubleQuoted ?? singleQuoted ?? unquoted])
    )
    if (!attributes.rel?.toLowerCase().split(/\s+/).includes('stylesheet') || !attributes.href) continue
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(attributes.href)) continue
    const asset = attributes.href.split(/[?#]/, 1)[0].replace(/^\//, '')
    sheets.add(path.join(distDir, asset))
  }
  return [...sheets].reduce((total, sheet) => total + gzipSync(readFileSync(sheet)).length, 0)
}

const LANDING = 'src/pages/Landing/index.js'
// The chunks of the home page's designs (src/pages/Landing/templates/index.js): one per design, loaded by the page.
const DESIGN_ENTRY = /^src\/pages\/Landing\/(?:templates\/[^/]+\/index|sections\/marketplace)\.js$/

/**
 * What a site downloads to paint its home page, beyond the entry: the Landing chunk (the page, its chrome and what the
 * designs share) plus the chunk of the design the site uses. The sites use one design each, so the cost of a design is
 * the Landing chunk and its static imports plus the design's own, minus what the entry already loads; a design that was
 * imported statically (back into the Landing chunk) has no chunk of its own and weighs on every site.
 * Gzip of each JS chunk and of the stylesheets the manifest ties to it, as for the entry.
 * @returns {{ common: number, designs: Record<string, number>, total: number, marketplace: number }|null} `common`: the Landing
 * chunk's closure; `designs[name]`: what the design adds to it; `total`: the largest `common + design` of a one-store or
 * franchise site (the marketplace's home is another surface, with the sign-in and sign-up forms: `marketplace` is its own
 * number, so a growth in one does not hide in the other); null when the build has no home page
 */
export const homeSizes = (distDir) => {
  let manifest
  try { manifest = JSON.parse(readFileSync(path.join(distDir, '.vite/manifest.json'), 'utf8')) } catch { return null }
  if (!manifest[LANDING]) return null
  const closure = (roots) => {
    const seen = new Set()
    const pending = [...roots]
    while (pending.length) {
      const key = pending.pop()
      if (seen.has(key)) continue
      if (!manifest[key]) throw new Error(`${key} is in the Vite manifest's imports but not in the manifest`)
      seen.add(key)
      pending.push(...(manifest[key].imports || []))
    }
    return seen
  }
  const weigh = (keys) => [...keys].reduce((total, key) => {
    const chunk = manifest[key]
    return total + [chunk.file, ...(chunk.css || [])].reduce((sum, file) => sum + gzipSync(readFileSync(path.join(distDir, file))).length, 0)
  }, 0)
  const entry = Object.keys(manifest).find((key) => manifest[key].isEntry && path.join(distDir, manifest[key].file) === entryOf(distDir))
  if (!entry) throw new Error('entry module is missing from the Vite manifest')
  const loadedByEntry = closure([entry])
  const without = (keys, other) => new Set([...keys].filter((key) => !other.has(key)))
  const common = without(closure([LANDING]), loadedByEntry)
  const designs = Object.fromEntries(Object.keys(manifest).filter((key) => DESIGN_ENTRY.test(key) && manifest[key].isDynamicEntry)
    .map((key) => [key.replace(/^src\/pages\/Landing\/(?:templates\/|sections\/)/, '').replace(/(?:\/index)?\.js$/, ''), weigh(without(without(closure([key]), loadedByEntry), common))]))
  const commonBytes = weigh(common)
  const { marketplace, ...sites } = designs
  return { common: commonBytes, designs, total: commonBytes + Math.max(0, ...Object.values(sites)), marketplace: commonBytes + (marketplace ?? 0) }
}

// Weight alone can miss a regression when other parts of the entry get smaller.
const assertMapArtworkDeferred = (distDir) => {
  const read = (file) => readFileSync(path.join(distDir, file), 'utf8')
  const manifest = JSON.parse(read('.vite/manifest.json'))
  const asset = manifest[MAP_ARTWORK]?.file
  if (!asset?.endsWith('.svg')) throw new Error('map artwork must be emitted as a separate SVG')
  const precache = read('sw.js').match(/\bprecacheAndRoute\((\[[^\]]*\])/)?.[1]
  if (!precache) throw new Error('Workbox precache is missing from the service worker')
  if (precache.includes(asset)) throw new Error(`map artwork is precached in sw.js (${asset})`)

  const svg = read(asset)
  const drawing = svg.match(/<path\s+d="([^"]+)"/)?.[1]?.slice(0, 60)
  if (!drawing) throw new Error('map artwork SVG is missing its drawing')
  const fingerprints = [drawing, encodeURIComponent(drawing), Buffer.from(svg).toString('base64')]
  const entryModule = entryOf(distDir)
  const entry = Object.keys(manifest).find(key => manifest[key].isEntry && path.join(distDir, manifest[key].file) === entryModule)
  if (!entry) throw new Error('entry module is missing from the Vite manifest')

  const pending = [entry]
  const visited = new Set()
  while (pending.length) {
    const key = pending.pop()
    if (visited.has(key)) continue
    visited.add(key)
    const chunk = manifest[key]
    const code = read(chunk.file)
    if (fingerprints.some(fingerprint => code.includes(fingerprint))) {
      throw new Error(`map artwork is embedded in ${chunk.file}`)
    }
    pending.push(...(chunk.imports || []))
  }
}

const kB = (bytes) => `${(bytes / 1024).toFixed(2)} kB`

const main = () => {
  const distDir = path.resolve(argument('--dist') || 'dist')
  const maxIncrease = Number(argument('--max-increase') ?? DEFAULT_MAX_INCREASE)
  const measureOnly = process.argv.includes('--measure-only')
  const update = process.argv.includes('--update')
  try {
    if (measureOnly && update) throw new Error('--measure-only cannot be combined with --update')
    if (!measureOnly) assertMapArtworkDeferred(distDir)
  } catch (error) {
    console.error(`entry-size: ${error.message}`)
    process.exit(1)
  }
  const home = homeSizes(distDir)
  if (!measureOnly && !Object.keys(home?.designs || {}).length) {
    console.error('entry-size: the build has no chunk per design of the home page (src/pages/Landing/templates/index.js): are the designs imported statically again?')
    process.exit(1)
  }
  const current = {
    entry_gzip_bytes: entryGzipBytes(distDir),
    entry_css_gzip_bytes: entryCssGzipBytes(distDir),
    ...(home && { home_gzip_bytes: home.total, home_marketplace_gzip_bytes: home.marketplace })
  }

  if (measureOnly) {
    const entry = path.basename(entryOf(distDir))
    for (const [label, bytes] of [[entry, current.entry_gzip_bytes], ['stylesheets linked in index.html', current.entry_css_gzip_bytes]]) {
      console.log(`entry-size: ${label} ${kB(bytes)} gzip (${bytes} bytes)`)
    }
    if (home) {
      console.log(`entry-size: home page, Landing chunk and what it loads beyond the entry ${kB(home.common)} gzip (${home.common} bytes)`)
      for (const [name, bytes] of Object.entries(home.designs)) console.log(`entry-size: home page, design ${name} adds ${kB(bytes)} gzip (${bytes} bytes), a site with it downloads ${kB(home.common + bytes)}`)
      console.log(`entry-size: home page, the largest a one-store or franchise site downloads ${kB(home.total)} gzip (${home.total} bytes)`)
    }
    return
  }

  if (update) {
    writeFileSync(BASELINE, `${JSON.stringify(current, null, 2)}\n`)
    console.log(`entry-size: baseline written, JS ${kB(current.entry_gzip_bytes)}, CSS ${kB(current.entry_css_gzip_bytes)} gzip`)
    return
  }

  const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'))
  let overBudget = false
  for (const [key, label] of [
    ['entry_gzip_bytes', path.basename(entryOf(distDir))],
    ['entry_css_gzip_bytes', 'stylesheets linked in index.html'],
    ['home_gzip_bytes', 'home page of the largest one-store or franchise design (Landing chunk + design)'],
    ['home_marketplace_gzip_bytes', 'home page of the marketplace (Landing chunk + its sections)']
  ]) {
    if (!Number.isSafeInteger(baseline[key]) || baseline[key] < 0) {
      throw new Error(`invalid or missing ${key} in ${BASELINE}`)
    }
    const delta = current[key] - baseline[key]
    console.log(`entry-size: ${label} ${kB(current[key])} gzip, baseline ${kB(baseline[key])}, ${delta >= 0 ? '+' : ''}${delta} bytes (limit +${maxIncrease})`)
    if (delta > maxIncrease) overBudget = true
  }
  if (overBudget) {
    console.error('FAIL: an entry asset budget grew more than the limit. For approved growth, run `node scripts/entry-size.mjs --update` and explain it in the PR.')
    process.exitCode = 1
  } else {
    console.log('OK')
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
