// Writes src/theme.dark-map.json from product.schema.json (part of `pnpm theme:compile`; `--check` is part of
// `pnpm theme:verify`): the schema's color derive rules, and for every color of a component or page the token,
// or the matrix role over a token, that it follows. src/utils/darkPalette.mjs uses it to move a resolved theme
// to its dark palette. The follow list is probed, not written by hand: the schema is resolved twice with a
// different color in every token, and a leaf follows the expression that gives what it received both times.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolve } from '@orderingco/ordering-theme-engine'
import { evaluate, fromOklch, ruleExpression } from '../../src/utils/darkPalette.mjs'

const ROOT = join(import.meta.dirname, '..', '..')
export const OUT = join(ROOT, 'src/theme.dark-map.json')
const isColor = (value) => typeof value === 'string' && /^(#|rgb)/.test(value)
const aliasOf = (value) => typeof value === 'string' ? value.match(/^\{color\.(\w+)\}$/)?.[1] : undefined

// Mid tones, far apart: over a light page `legible` darkens them, over a dark one it lightens them,
// so a role built over a token never answers the token itself, and `shade` keeps them apart.
const PROBES = [
  { background: '#FEFEFD', color: (i) => fromOklch(0.66 + (i % 4) * 0.045, 0.11, (i * 47) % 360) },
  { background: '#050607', color: (i) => fromOklch(0.36 + (i % 5) * 0.035, 0.09, (i * 71 + 13) % 360) }
]

// What a leaf may receive: a token as it is, or a role of a component's matrix color
const candidates = (schema, names) => {
  const found = new Map(names.map((name) => [JSON.stringify(name), name]))
  for (const component of Object.values(schema.components)) {
    const roles = component.$extensions?.['co.ordering']?.matrix?.roles
    if (!roles) continue
    for (const [colorName, color] of Object.entries(component.colors)) {
      if (colorName.startsWith('$')) continue
      const expression = (role) => {
        const own = aliasOf(color[role]?.$value)
        const rule = roles[role]
        if (own || !rule) return own
        const { from, over, ...rest } = rule
        const source = expression(from)
        if (!source) return undefined
        const built = ruleExpression({ ...rest, from: '{color.from}', over: over && '{color.over}' })
        return built.map((part) => part === 'from' ? source : part === 'over' ? aliasOf(over) : part)
      }
      for (const role of Object.keys(color)) {
        const built = role.startsWith('$') ? undefined : expression(role)
        if (built) found.set(JSON.stringify(built), built)
      }
    }
  }
  return [...found.values()]
}

export function buildDarkMap (schema = JSON.parse(readFileSync(join(ROOT, 'product.schema.json'), 'utf8'))) {
  const names = Object.keys(schema.tokens.color).filter((name) => !name.startsWith('$'))
  const derive = Object.fromEntries(names.flatMap((name) => {
    const rule = schema.tokens.color[name].$extensions?.['co.ordering']?.derive
    return rule ? [[name, rule]] : []
  }))
  const probes = PROBES.map(({ background, color }) => {
    const palette = Object.fromEntries(names.map((name, i) => [name, name === 'background' ? background : color(i)]))
    return { palette, theme: resolve(schema, { tokens: { color: palette } }) }
  })
  const expressions = candidates(schema, names)
  const answers = new Map()
  const signature = (colors) => colors.join(' ').toUpperCase()
  for (const expression of expressions) {
    const key = signature(probes.map(({ palette }) => evaluate(expression, palette) ?? ''))
    if (!answers.has(key)) answers.set(key, expression)
  }
  const follow = {}
  const walk = (node, others, path) => {
    if (node && typeof node === 'object') for (const [key, child] of Object.entries(node)) walk(child, others?.[key], `${path}.${key}`)
    else if (isColor(node) && isColor(others)) {
      const expression = answers.get(signature([node, others]))
      if (expression !== undefined) follow[path] = expression
    }
  }
  for (const section of ['components', 'pages']) walk(probes[0].theme[section], probes[1].theme[section], section)
  return { derive, follow }
}

const render = (map) => `${JSON.stringify(map)}\n`

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const built = render(buildDarkMap())
  if (process.argv.includes('--check')) {
    if (readFileSync(OUT, 'utf8') !== built) {
      console.error('src/theme.dark-map.json out of date: run pnpm theme:compile')
      process.exit(1)
    }
    console.log('theme dark map is up to date')
  } else {
    writeFileSync(OUT, built)
    console.log(`wrote ${OUT}`)
  }
}
