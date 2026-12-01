import { contrast, isLight, legible, mix, onColor, rgbOf, shade } from '@orderingco/ordering-theme-engine/colors'

/**
 * The dark palette of a theme (implementation notes, tonal OKLCH) and the colors that
 * follow it. Plain ESM: the app (appTheme.js) and the node guard
 * (scripts/design/contrast-guard.mjs) read the same rules.
 *
 * The API sends a theme resolved: a component that follows `{color.primary}`
 * arrives as a hex. src/theme.dark-map.json (generated from product.schema.json
 * by scripts/design/dark-map.mjs) says which token each component color
 * follows, so remapColors can move it with the palette.
 */

export const BASES = ['background', 'surface', 'surface_alt', 'text', 'text_muted', 'text_disabled', 'border', 'border_strong',
  'primary', 'on_primary', 'secondary', 'on_secondary', 'overlay', 'on_overlay', 'inverse_surface', 'on_inverse',
  'success', 'on_success', 'warning', 'on_warning', 'danger', 'on_danger', 'info', 'on_info', 'disabled', 'rating', 'favorite']
const ACCENTS = ['primary', 'secondary', 'success', 'warning', 'danger', 'info', 'rating', 'favorite']
const WITH_ON = ['primary', 'secondary', 'success', 'warning', 'danger', 'info'] // rating and favorite have no on_*

const hex = (...channels) => '#' + channels.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase()

// OKLCH (Björn Ottosson). fromOklch clips to sRGB by lowering the chroma, with L and hue fixed.
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const gam = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)

export function toOklch (color) {
  const { r, g, b } = rgbOf(color)
  const [R, G, B] = [r, g, b].map((v) => lin(v / 255))
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [L, Math.hypot(a, bb), ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360]
}

const oklchLinear = (L, C, h) => {
  const a = C * Math.cos((h * Math.PI) / 180)
  const b = C * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
}

export function fromOklch (L, C, h) {
  const inGamut = (chroma) => oklchLinear(L, chroma, h).every((v) => v >= -1e-4 && v <= 1 + 1e-4)
  let chroma = C
  if (!inGamut(C)) {
    let low = 0
    let high = C
    for (let i = 0; i < 30; i++) {
      const mid = (low + high) / 2
      if (inGamut(mid)) low = mid
      else high = mid
    }
    chroma = low
  }
  return hex(...oklchLinear(L, chroma, h).map((v) => 255 * gam(Math.max(0, Math.min(1, v)))))
}

/** `color` (maybe with alpha) over the opaque `background`: what the eye sees. */
export function composite (color, background) {
  const c = rgbOf(color)
  const b = rgbOf(background)
  return c.a === 1 ? color : hex(...['r', 'g', 'b'].map((k) => c[k] * c.a + b[k] * (1 - c.a)))
}

/**
 * The surface a logo without a dark version sits on in dark mode: the one it
 * was drawn for, the light theme's header background (`values`: the light ones).
 * shortcut: the base one only; read platforms.mobile_web too if a theme paints
 * its phone header another way.
 */
export const logoPlate = (values) => composite(values.components.header.base.background, values.tokens.color.background)

/**
 * `overlay` with the least extra alpha that keeps `onOverlayColor` at AA over
 * it on `background`; the same value when it already does, when no alpha can,
 * or when it paints nothing (a theme without a veil keeps none).
 */
export function readableOverlay (overlay, onOverlayColor, background) {
  const own = rgbOf(overlay)
  const passes = (color) => contrast(onOverlayColor, composite(color, background)) >= 4.5
  if (!own?.a || !rgbOf(onOverlayColor) || !rgbOf(background) || passes(overlay)) return overlay
  for (let step = Math.floor(own.a * 100) + 1; step <= 100; step++) {
    const next = `rgba(${own.r},${own.g},${own.b},${step / 100})`
    if (passes(next)) return next
  }
  return overlay
}

// Below this chroma (OKLCH) a secondary is a gray, not a color
const NEUTRAL_SECONDARY_CHROMA = 0.02

// Lightness of each neutral in dark; their hue stays and their chroma is capped.
const NEUTRAL_LIGHTNESS = { background: 0.17, surface: 0.21, surface_alt: 0.25, border: 0.32, disabled: 0.38, border_strong: 0.58, text_disabled: 0.52, text_muted: 0.78, text: 0.95 }

/** The dark bases of a light theme's colors (the 27 of BASES). */
export function deriveDarkBases (light) {
  const dark = {}
  for (const [key, lightness] of Object.entries(NEUTRAL_LIGHTNESS)) {
    const [, chroma, hue] = toOklch(light[key])
    dark[key] = fromOklch(lightness, Math.min(chroma, 0.02), hue)
  }
  dark.inverse_surface = dark.text
  dark.on_inverse = dark.background
  for (const key of ACCENTS) {
    const [l, chroma, hue] = toOklch(light[key])
    // a secondary that is a neutral gray (the default one) has no hue to carry into the dark: it is a neutral surface one step above
    // the page, with the page's text, as a light slab of lightened gray (#C4C4C4) over a dark page was not a secondary but a spotlight
    if (key === 'secondary' && chroma < NEUTRAL_SECONDARY_CHROMA) {
      dark.secondary = dark.surface_alt
      dark.on_secondary = dark.text
      continue
    }
    let accent = fromOklch(Math.max(0.68, Math.min(0.82, l)), chroma, hue)
    accent = legible(accent, dark.surface, 3.0) ?? accent
    // pure black or white always reaches 4.5:1 on a color, so the fill needs no second pass
    if (WITH_ON.includes(key)) dark[`on_${key}`] = onColor(accent)
    dark[key] = accent
  }
  dark.overlay = 'rgba(0,0,0,0.6)'
  dark.on_overlay = '#FFFFFF'
  return Object.fromEntries(BASES.map((key) => [key, dark[key]]))
}

/**
 * The value of an expression of the dark map over a palette: a token name, or
 * `['shade', e, amount]`, `['mix', e, over, amount]`,
 * `['legible', e, over, ratio, step]` (the schema's derive and matrix rules).
 */
export function evaluate (expression, palette) {
  if (!Array.isArray(expression)) return palette[expression] ?? null
  const [op, from, ...rest] = expression
  const color = evaluate(from, palette)
  if (op === 'shade') return shade(color, rest[0])
  if (op === 'mix') return mix(color, evaluate(rest[0], palette), rest[1])
  if (op === 'legible') return legible(color, evaluate(rest[0], palette), rest[1], rest[2])
  return color
}

/** A schema derive rule (`{ op, from: '{color.x}', … }`) as an expression. */
export function ruleExpression ({ op, from, over, amount, contrast: ratio = 4.5, step = 0.01 }) {
  const name = (value) => value.slice('{color.'.length, -1)
  if (op === 'shade') return ['shade', name(from), amount]
  if (op === 'mix') return ['mix', name(from), name(over), amount]
  if (op === 'legible') return ['legible', name(from), name(over), ratio, step]
  return name(from)
}

/**
 * Every color of the dark mode from the light ones (resolved, the whole
 * `tokens.color`): the derived bases, the theme's `modes.dark.color` over
 * them, and the derived colors (pressed, subtle, text) by the schema's
 * `rules` over that palette. A theme that is already dark is its own dark.
 */
export function darkColors (light, override, rules) {
  const own = override ?? {}
  const identity = isLight(light.background) === false
  const dark = { ...light, ...(identity ? null : deriveDarkBases(light)), ...own }
  // a fill the override moves without its text keeps that text only while it reads on it
  for (const [fill, on] of [...WITH_ON.map((key) => [key, `on_${key}`]), ['inverse_surface', 'on_inverse']]) {
    if (fill in own && !(on in own) && contrast(dark[on], dark[fill]) < 4.5) dark[on] = onColor(dark[fill]) ?? dark[on]
  }
  const pending = new Set(Object.keys(rules).filter((key) => !(key in own)))
  const inputs = (expression) => Array.isArray(expression)
    ? [...inputs(expression[1]), ...(expression[0] === 'mix' || expression[0] === 'legible' ? inputs(expression[2]) : [])]
    : [expression]
  while (pending.size) {
    const ready = [...pending].filter((key) => inputs(ruleExpression(rules[key])).every((input) => !pending.has(input)))
    // (a cycle, which the engine refuses, would stop here instead of looping)
    if (!ready.length) break
    for (const key of ready) {
      const expression = ruleExpression(rules[key])
      // in a dark theme what the override does not move keeps the theme's own value
      if (!identity || inputs(expression).some((input) => dark[input] !== light[input])) {
        dark[key] = evaluate(expression, dark) ?? dark[key]
      }
      pending.delete(key)
    }
  }
  return dark
}

// The tokens an override color may stand for, by what the property paints.
const ROLE_TOKENS = {
  fill: ['background', 'surface', 'surface_alt', 'primary', 'primary_pressed', 'primary_subtle', 'secondary', 'secondary_pressed', 'secondary_subtle',
    'success', 'success_subtle', 'warning', 'warning_subtle', 'danger', 'danger_subtle', 'info', 'info_subtle', 'inverse_surface', 'disabled', 'rating', 'favorite'],
  text: ['text', 'text_muted', 'text_disabled', 'on_primary', 'on_secondary', 'on_success', 'on_warning', 'on_danger', 'on_info', 'on_inverse', 'on_overlay',
    'primary_text', 'success_text', 'warning_text', 'danger_text', ...ACCENTS],
  line: ['border', 'border_strong', 'disabled', ...ACCENTS]
}
// The page's neutral layers, often one color in light and three in dark. A
// subtle color can share their near-gray value after rounding to sRGB (the
// default secondary_subtle does). Only treat it as neutral below this chroma.
const NEUTRAL_SURFACES = ['surface', 'surface_alt', 'background']
const NEUTRAL_CHROMA = 0.005

// The one color a theme's own `value` moves to, or null when it is in doubt
const movedColor = (value, role, from, to) => {
  const named = (tokens) => tokens.filter((token) => same(from[token], value))
  let matches = named(ROLE_TOKENS[role] ?? [])
  // a background of a line color
  if (!matches.length && role === 'fill') matches = named(['border', 'border_strong'])
  const surface = NEUTRAL_SURFACES.find((token) => matches.includes(token))
  if (surface && matches.every((token) => NEUTRAL_SURFACES.includes(token) ||
    (token.endsWith('_subtle') && toOklch(value)[1] < NEUTRAL_CHROMA))) {
    return to[surface]
  }
  const moved = new Set(matches.map((token) => to[token]))
  return moved.size === 1 ? [...moved][0] : null
}

// What a color property paints, or null when its name does not say it. Shadows and veils over photos stay as they are.
const roleOf = (path) => {
  if (path.some((key) => /shadow|overlay|gradient|veil|scrim/.test(key))) return 'fixed'
  const key = path[path.length - 1]
  if (/border/.test(key) || /^(indicator|unchecked)$/.test(key) || (key === 'color' && /border|divider/.test(path[path.length - 2]))) return 'line'
  if (/background$|^(fill|main|subtle|pressed|checked)$/.test(key)) return 'fill'
  if (/(^|_)color$|^(ink|on|active|inactive)$/.test(key)) return 'text'
  return null
}

const COLOR = /^(#[0-9a-f]{3,8}|rgba?\([^)]*\)|transparent)$/i
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && a.replace(/\s/g, '').toUpperCase() === b.replace(/\s/g, '').toUpperCase()

// The map names a component's own path; a group's scope and a platform's override follow the same one.
const mapKey = (path) => path.join('.')
  .replace(/^platforms\.[^.]+\./, '')
  .replace(/^components\.[^.]+\.scope\./, 'components.')

/**
 * `values` (a complete theme) with every color of its components, pages and
 * platforms moved from the palette `from` to `to`. A color that is still what
 * its token says (the dark map) follows it. Any other one is the theme's own:
 * it moves only when every token of its role with that value moves to the same
 * color (or they are all neutral surfaces: movedColor), else it is kept, and
 * its path goes to `kept`. `values` is not changed.
 */
export function remapColors (values, from, to, follow, kept) {
  const colorOf = (value, path) => {
    const expression = follow[mapKey(path)]
    if (expression !== undefined && same(value, evaluate(expression, from))) return evaluate(expression, to) ?? value
    const role = roleOf(path)
    if (role === 'fixed' || same(value, 'transparent')) return value
    const moved = movedColor(value, role, from, to)
    if (moved) return moved
    kept?.push(path.join('.'))
    return value
  }
  const walk = (node, path) => {
    if (typeof node === 'string') return COLOR.test(node) ? colorOf(node, path) : node
    if (!node || typeof node !== 'object') return node
    let changed = false
    const entries = Object.entries(node).map(([key, child]) => {
      const next = walk(child, [...path, key])
      changed = changed || next !== child
      return [key, next]
    })
    if (!changed) return node
    return Array.isArray(node) ? entries.map(([, child]) => child) : Object.fromEntries(entries)
  }
  return {
    ...values,
    tokens: { ...values.tokens, color: to },
    components: walk(values.components, ['components']),
    pages: walk(values.pages, ['pages']),
    platforms: walk(values.platforms, ['platforms'])
  }
}
