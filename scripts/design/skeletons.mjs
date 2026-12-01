// The designs the builder lets a store choose, and the loading skeleton each of them must have .
//
//   RULE: the loading skeleton of a page with eligible designs has the structure of the design that is selected (its
//   columns, bars, search, cover, rows or cards, cart), so nothing jumps when the content arrives. Every design has
//   its own. The rule and how to build one: docs/THEMING.md, "Loading skeletons follow the selected design".
//
// A design is a value of an option with the `cards` control of product.schema.json (the picker with drawings in the
// builder). `scripts/design/skeletons.json` says what each of those options is: a PAGE (its skeleton file or files, its browser spec,
// the values whose skeleton is still `pending`, each with its reason, and the values that are `exempt`: a design with no
// loading of its own, with the reason) or `ignored` (a cards option that is not a page's design, with the reason). tests/design/skeletons.test.mjs fails when the schema has a design the file does not
// know, a value with no skeleton and no declared reason, or a skeleton whose file or spec is gone. The browser specs
// draw the values this module reads from the schema, so a new value is tested the day it is added.
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const REGISTRY_FILE = path.join(ROOT, 'scripts/design/skeletons.json')

export const readSchema = (root = ROOT) => JSON.parse(readFileSync(path.join(root, 'product.schema.json'), 'utf8'))
export const readRegistry = (root = ROOT) => JSON.parse(readFileSync(path.join(root, 'scripts/design/skeletons.json'), 'utf8'))

/**
 * Every option of the schema with the `cards` control: `{ 'components.store_page.base.template': ['menu_index', …] }`,
 * the values in the schema's order. Its path is the one of the token (`components.<component>.base.<key>`).
 */
export const designOptions = (schema = readSchema()) => {
  const found = {}
  const walk = (node, trail) => {
    if (!node || typeof node !== 'object') return
    if (node.$type === 'option' && node.$extensions?.['co.ordering.editor']?.control === 'cards') {
      found[trail.join('.')] = node.$extensions['co.ordering'].options
    }
    for (const [key, child] of Object.entries(node)) if (key !== '$extensions') walk(child, [...trail, key])
  }
  walk(schema, [])
  return found
}

/** The values of one design option, from the schema (the browser specs draw these) */
export const designValues = (option, schema = readSchema()) => {
  const values = designOptions(schema)[option]
  if (!values) throw new Error(`product.schema.json has no \`cards\` option ${option}`)
  return values
}

/**
 * What is wrong between the schema and the registry, as sentences (empty when it is coherent). `root` is where the
 * files the registry names are looked for.
 */
export const skeletonProblems = ({ schema = readSchema(), registry = readRegistry(), root = ROOT } = {}) => {
  const problems = []
  const options = designOptions(schema)
  for (const [option, values] of Object.entries(options)) {
    const page = registry.pages?.[option]
    if (registry.ignored?.[option]) {
      if (page) problems.push(`${option} is both a page and ignored in scripts/design/skeletons.json`)
      if (typeof registry.ignored[option] !== 'string' || !registry.ignored[option].trim()) problems.push(`${option} is ignored without a reason`)
      continue
    }
    if (!page) {
      problems.push(`${option} (${values.join(', ')}) is a design the builder offers and has no skeleton: add its page to scripts/design/skeletons.json (skeleton, spec) or, if it is not a page's design, ignore it with the reason`)
      continue
    }
    const pending = page.pending ?? {}
    const exempt = page.exempt ?? {}
    for (const [kind, map] of [['pending', pending], ['exempt', exempt]]) {
      for (const value of values) {
        const reason = map[value]
        if (reason !== undefined && (typeof reason !== 'string' || !reason.trim())) problems.push(`${option}: "${value}" is ${kind} without a reason`)
      }
      for (const value of Object.keys(map)) {
        if (!values.includes(value)) problems.push(`${option}: ${kind} "${value}" is not a value of the schema`)
      }
    }
    for (const value of Object.keys(exempt)) {
      if (value in pending) problems.push(`${option}: "${value}" is both pending and exempt`)
    }
    if (values.some((value) => !(value in pending) && !(value in exempt))) {
      const files = [page.skeleton].flat().filter(Boolean)
      if (!files.length) problems.push(`${option}: its page names no skeleton file`)
      for (const file of files) if (!existsSync(path.join(root, file))) problems.push(`${option}: the skeleton file ${file} does not exist`)
      const spec = page.spec && path.join(root, page.spec)
      if (!spec || !existsSync(spec)) problems.push(`${option}: the spec ${page.spec} does not exist`)
      else if (!readFileSync(spec, 'utf8').includes(`'${option}'`)) problems.push(`${option}: ${page.spec} does not draw the values of ${option} (it must call designValues('${option}'))`)
    }
  }
  for (const option of [...Object.keys(registry.pages ?? {}), ...Object.keys(registry.ignored ?? {})]) {
    if (!(option in options)) problems.push(`${option} is in scripts/design/skeletons.json and is not a \`cards\` option of the schema (stale entry)`)
  }
  return problems
}

/** The designs whose skeleton is declared pending: `[{ option, value, reason }]` */
export const pendingSkeletons = (registry = readRegistry()) => Object.entries(registry.pages ?? {})
  .flatMap(([option, page]) => Object.entries(page.pending ?? {}).map(([value, reason]) => ({ option, value, reason })))
