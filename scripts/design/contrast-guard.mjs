// Contrast guard of both modes (implementation notes, part of `pnpm design:check`): every test theme of
// src/ui/src/design-system/preview/themes.js, built by the web's own buildAppTheme, must reach WCAG AA on its
// text, fill and state pairs in light and in dark.
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runnerImport } from 'vite'
import { contrast } from '@orderingco/ordering-theme-engine/colors'
import { composite, logoPlate } from '../../src/utils/darkPalette.mjs'

const ROOT = join(import.meta.dirname, '..', '..')
export const TEST_THEMES = ['defaults', 'typefaces', 'cafe', 'grill', 'grocery']

// [first color, the color under it, minimum]: 4.5 for text, 3 for what is not text (a fill or a field's border)
export const PAIRS = [
  ['text', 'background', 4.5], ['text', 'surface', 4.5], ['text_muted', 'surface', 4.5], ['text_muted', 'surface_alt', 4.5],
  ['primary_text', 'background', 4.5], ['primary_text', 'primary_subtle', 4.5], ['on_primary', 'primary', 4.5], ['on_secondary', 'secondary', 4.5],
  ['primary', 'background', 3], ['border_strong', 'surface', 3],
  ['on_success', 'success', 4.5], ['on_danger', 'danger', 4.5], ['on_warning', 'warning', 4.5], ['on_info', 'info', 4.5],
  ['success_text', 'background', 4.5], ['danger_text', 'background', 4.5], ['warning_text', 'background', 4.5],
  ['success_text', 'success_subtle', 4.5], ['danger_text', 'danger_subtle', 4.5], ['warning_text', 'warning_subtle', 4.5],
  ['on_overlay', 'overlay', 4.5], ['on_inverse', 'inverse_surface', 4.5]
]

/** The ratio of every pair over `colors` (a whole `tokens.color`). A color with alpha is painted over the page first. */
export function measure (colors) {
  const painted = (key) => composite(colors[key], colors.background)
  return PAIRS.map(([fg, bg, minimum]) => {
    const ratio = contrast(painted(fg), painted(bg))
    return { id: `${fg} / ${bg}`, ratio, minimum, pass: ratio >= minimum }
  })
}

/**
 * The plate of a logo without a dark version (logoPlate, over `light`, the light values): the header's own ink,
 * which the logo was drawn to read like, must read on it at AA. (The plate of an illustration is the light
 * `surface`, whose pairs are measured above.)
 */
export function measurePlate (light) {
  const plate = logoPlate(light)
  const ratio = contrast(composite(light.components.header.base.color, plate), plate)
  return { id: 'header ink / logo plate', ratio, minimum: 4.5, pass: ratio >= 4.5 }
}

/** What fails in each mode of `themes` (`{ name: <app theme> }`), one line each. A theme without a dark mode has only its light one. */
export function failures (themes) {
  return Object.entries(themes).flatMap(([name, theme]) => [['light', theme], ['dark', theme.dark]]
    .filter(([, view]) => view)
    // (the ratio is cut, not rounded, so 4.499 does not print as 4.50)
    .flatMap(([mode, view]) => [...measure(view.values.tokens.color), ...(view.light ? [measurePlate(view.light.values)] : [])]
      .filter((pair) => !pair.pass)
      .map((pair) => `${name} ${mode}: ${pair.id} is ${(Math.floor(pair.ratio * 100) / 100).toFixed(2)}, needs ${pair.minimum}`)))
}

/** The web's modules, loaded as vite resolves them (the app's aliases and its assets). */
export async function loadThemes () {
  const inlineConfig = {
    root: ROOT,
    configFile: false,
    logLevel: 'error',
    resolve: { alias: [{ find: /^~ui\//, replacement: `${ROOT}/src/ui/` }, { find: /^~\//, replacement: `${ROOT}/src/` }] }
  }
  const load = async (path) => (await runnerImport(join(ROOT, path), inlineConfig)).module
  const [{ THEME_ENVELOPES }, { buildAppTheme }] = await Promise.all([
    load('src/ui/src/design-system/preview/themes.js'), load('src/utils/appTheme.js')])
  return { THEME_ENVELOPES, buildAppTheme }
}

/**
 * The themes that are not what their envelope says, or have no dark mode: buildAppTheme falls back to the
 * defaults for a theme it cannot build, which would pass unmeasured. (The veil may be darkened.)
 */
export const unbuilt = (themes, envelopes) => Object.keys(themes).filter((name) => !themes[name].dark ||
  Object.entries(envelopes[name].values.tokens?.color ?? {}).some(([key, color]) => key !== 'overlay' && themes[name].values.tokens.color[key] !== color))

/** Prints the result and returns the process exit code. */
export function report (themes, log = console) {
  const found = failures(themes)
  const dark = Object.values(themes).filter((theme) => theme.dark).length
  if (!found.length) {
    log.log(`contrast guard: ${Object.keys(themes).length} themes pass AA in light, ${dark} in dark`)
    return 0
  }
  log.error(`contrast guard: ${found.length} pair(s) under AA\n  ${found.join('\n  ')}`)
  return 1
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { THEME_ENVELOPES, buildAppTheme } = await loadThemes()
  const themes = Object.fromEntries(TEST_THEMES.map((name) => [name, buildAppTheme(null, THEME_ENVELOPES[name])]))
  const lost = unbuilt(themes, THEME_ENVELOPES)
  if (lost.length) console.error(`contrast guard: not built as its envelope says, or without a dark mode: ${lost.join(', ')}`)
  process.exitCode = lost.length ? 1 : report(themes)
}
