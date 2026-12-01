import fs from 'fs'
import path from 'path'
import { describe, expect, it } from 'vitest'

const SRC_ROOT = path.resolve(__dirname, '../../..')
const SUBMODULE_DIR = path.join(SRC_ROOT, '@', 'components')
const ALLOWED_FILES = [
  path.join(SRC_ROOT, 'index.js'), // DEV-only LocalMarketplacePreview
  path.join(SRC_ROOT, 'pages', 'Landing', 'templates', 'shared', 'LandingHeroMedia.jsx') // degrades to null by design
]
// a loadable / lazy call (loadable.lib included); its whole argument is scanned, whatever the loader's shape
const LAZY_CALL = /\b(loadable(\.lib)?|lazy)\(/g
const IMPORT_CALL = /\bimport\(/g
const RETRIED_IMPORT = /lazyRetry\(\s*(async\s*)?\(\)\s*=>\s*$/

// the text of the call's argument, from its opening parenthesis to the matching closing one
const callArgument = (text, openIndex) => {
  let depth = 0
  for (let i = openIndex; i < text.length; i++) {
    if (text[i] === '(') depth++
    else if (text[i] === ')' && --depth === 0) return text.slice(openIndex + 1, i)
  }
  return text.slice(openIndex + 1)
}

const bareImportsIn = (text) => [...text.matchAll(LAZY_CALL)].flatMap((call) => {
  const openIndex = call.index + call[0].length - 1
  const argument = callArgument(text, openIndex)
  return [...argument.matchAll(IMPORT_CALL)]
    .filter((match) => !RETRIED_IMPORT.test(argument.slice(0, match.index)))
    .map((match) => openIndex + 1 + match.index)
})

const listSourceFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const fullPath = path.join(dir, entry.name)
  if (entry.isDirectory()) {
    if (entry.name === '__tests__' || entry.name === 'node_modules' || fullPath === SUBMODULE_DIR) return []
    return listSourceFiles(fullPath)
  }
  return /\.jsx?$/.test(entry.name) && !ALLOWED_FILES.includes(fullPath) ? [fullPath] : []
})

describe('lazy imports go through lazyRetry ', () => {
  it('has no bare loadable/lazy dynamic import in production code', () => {
    const offenders = listSourceFiles(SRC_ROOT).flatMap((file) => {
      const text = fs.readFileSync(file, 'utf8')
      return bareImportsIn(text).map((index) => {
        const line = text.slice(0, index).split('\n').length
        return `${path.relative(SRC_ROOT, file)}:${line}`
      })
    })
    expect(offenders).toEqual([])
  })

  it('sees an import in any loader shape, and accepts one wrapped in lazyRetry', () => {
    expect(bareImportsIn("loadable(() => import('./a'))")).toHaveLength(1)
    expect(bareImportsIn("lazy(async () => { const m = await import('./a'); return m })")).toHaveLength(1)
    expect(bareImportsIn("loadable(async () => Promise.all([import('./a'), lazyRetry(() => import('./b'))]))")).toHaveLength(1)
    expect(bareImportsIn("loadable.lib(() => import('./a'))")).toHaveLength(1)
    expect(bareImportsIn("loadable(() => lazyRetry(() => import('./a')).then((m) => m.A))")).toHaveLength(0)
  })
})
