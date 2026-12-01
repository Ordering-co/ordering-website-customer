import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import SCHEMA from '../../../product.schema.json'

// `site.$extensions["co.ordering.settings"]` declares which project settings
// (api-core `configs.key`) this web follows. The dashboard shows it as
// "Applies in" and reads it with these same rules (docs/THEMING.md, "Project
// settings the web follows"). The checks are pure functions so the negative
// cases test the rule, not a mutated schema.

const SRC = resolve(__dirname, '../..')
const SUPPORT = ['full', 'partial', 'none']
const KEY = /^[a-z0-9_]+$/
const NOTE_KEY = /^[A-Z0-9_]+$/
const NOTE_MAX = 140

/** The problems of the declaration's block, as a list of texts (empty when it is valid). */
export const declarationProblems = (block) => {
  if (!block || typeof block !== 'object') return ['the block is missing']
  const problems = []
  if (block.version !== 1) problems.push(`version is ${JSON.stringify(block.version)}, not 1`)
  if (!Array.isArray(block.settings) || block.settings.length === 0) return [...problems, 'settings is not a list with entries']
  const seen = new Set()
  block.settings.forEach((entry, index) => {
    const name = typeof entry?.key === 'string' ? entry.key : `#${index}`
    if (typeof entry?.key !== 'string' || !KEY.test(entry.key)) problems.push(`${name}: key is not ${KEY}`)
    else if (seen.has(entry.key)) problems.push(`${name}: repeated`)
    else seen.add(entry.key)
    if (!SUPPORT.includes(entry?.support)) problems.push(`${name}: support ${JSON.stringify(entry?.support)} is not one of ${SUPPORT.join(', ')}`)
    const hasNote = entry?.note !== undefined
    if (entry?.support === 'full') {
      if (hasNote) problems.push(`${name}: a full entry carries no note`)
    } else if (SUPPORT.includes(entry?.support)) {
      if (typeof entry.note !== 'string' || entry.note.trim() === '') problems.push(`${name}: a ${entry.support} entry needs a note`)
    }
    if (hasNote && (typeof entry.note !== 'string' || entry.note.length > NOTE_MAX)) problems.push(`${name}: note is longer than ${NOTE_MAX} characters or not a text`)
    if (entry?.note_key !== undefined && (typeof entry.note_key !== 'string' || !NOTE_KEY.test(entry.note_key))) problems.push(`${name}: note_key is not ${NOTE_KEY}`)
  })
  return problems
}

/** The declared keys that no source reads. `sources` is a list of file contents. */
export const keysNobodyReads = (keys, sources) => keys.filter((key) => {
  const word = new RegExp(`(^|[^A-Za-z0-9_])${key}([^A-Za-z0-9_]|$)`)
  return !sources.some((text) => word.test(text))
})

const NOT_CODE = /(__tests__|\.test\.|\.stories\.|\.spec\.|[\\/]setupTests\.js$)/
const CODE = /\.(js|jsx|ts|tsx)$/

const readCode = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
  const path = join(dir, item.name)
  if (item.isDirectory()) return item.name === 'node_modules' || item.name === '.git' || item.name === '__tests__' ? [] : readCode(path)
  return CODE.test(item.name) && !NOT_CODE.test(path) ? [readFileSync(path, 'utf8')] : []
})

const BLOCK = SCHEMA.site?.$extensions?.['co.ordering.settings']

describe('settings the web follows (product.schema.json, site.$extensions["co.ordering.settings"])', () => {
  it('is declared and follows the contract', () => {
    expect(declarationProblems(BLOCK)).toEqual([])
  })

  it('declares every setting once', () => {
    const keys = BLOCK.settings.map((entry) => entry.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('declares only settings that the code of the web reads (src/, submodule included)', () => {
    const sources = readCode(SRC)
    expect(sources.length).toBeGreaterThan(100)
    expect(keysNobodyReads(BLOCK.settings.map((entry) => entry.key), sources)).toEqual([])
  })
})

describe('declarationProblems', () => {
  const valid = { version: 1, settings: [{ key: 'a_key', support: 'full' }, { key: 'b_key', support: 'partial', note_key: 'NOTE_B', note: 'Only some of it.' }] }
  const withEntry = (entry) => ({ ...valid, settings: [...valid.settings, entry] })

  it('accepts a valid block', () => {
    expect(declarationProblems(valid)).toEqual([])
  })

  it('rejects a missing block, an unknown version and an empty list', () => {
    expect(declarationProblems(undefined)).not.toEqual([])
    expect(declarationProblems({ ...valid, version: 2 })).not.toEqual([])
    expect(declarationProblems({ version: 1, settings: [] })).not.toEqual([])
  })

  it('rejects a repeated key, a bad key and an unknown support', () => {
    expect(declarationProblems(withEntry({ key: 'a_key', support: 'full' }))).not.toEqual([])
    expect(declarationProblems(withEntry({ key: 'Bad-Key', support: 'full' }))).not.toEqual([])
    expect(declarationProblems(withEntry({ key: 'c_key', support: 'mostly' }))).not.toEqual([])
  })

  it('needs a note with partial and none, and forbids it with full', () => {
    expect(declarationProblems(withEntry({ key: 'c_key', support: 'partial' }))).not.toEqual([])
    expect(declarationProblems(withEntry({ key: 'c_key', support: 'none' }))).not.toEqual([])
    expect(declarationProblems(withEntry({ key: 'c_key', support: 'none', note: 'Not used.' }))).toEqual([])
    expect(declarationProblems(withEntry({ key: 'c_key', support: 'full', note: 'Used.' }))).not.toEqual([])
  })

  it('limits the note to 140 characters and checks the note key', () => {
    expect(declarationProblems(withEntry({ key: 'c_key', support: 'partial', note: 'x'.repeat(140) }))).toEqual([])
    expect(declarationProblems(withEntry({ key: 'c_key', support: 'partial', note: 'x'.repeat(141) }))).not.toEqual([])
    expect(declarationProblems(withEntry({ key: 'c_key', support: 'partial', note: 'Some.', note_key: 'lower_case' }))).not.toEqual([])
  })
})

describe('keysNobodyReads', () => {
  const sources = ['const a = configs?.order_types_allowed?.value', "configs.guest_checkout_enabled === '1'"]

  it('finds the keys that appear as a word in some source', () => {
    expect(keysNobodyReads(['order_types_allowed', 'guest_checkout_enabled'], sources)).toEqual([])
  })

  it('flags a key nobody reads', () => {
    expect(keysNobodyReads(['not_a_real_setting_key'], sources)).toEqual(['not_a_real_setting_key'])
  })

  it('does not take a longer key for the key it ends with', () => {
    expect(keysNobodyReads(['order_types_allowed'], ['unaddressed_order_types_allowed'])).toEqual(['order_types_allowed'])
  })
})
