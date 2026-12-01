import { describe, expect, it } from 'vitest'
import { LUCIDE_ICON_REGISTRY } from '../lucideRegistry'

// The wallet and the offers pages draw their icons with the registry's names; `Icon` renders nothing for a name it does not
// have (and only warns in development), so a typo is an icon that silently is not there. This reads the sources: every
// name given to `<Icon name=…>`, every `icon: '…'` of a table, and every chevron or arrow name must be in the registry.
const sources = import.meta.glob(['../../Wallets/**/*.js', '../../Promotions/**/*.js', '!**/__tests__/**'], { query: '?raw', import: 'default', eager: true })

const quoted = (text) => [...text.matchAll(/'([A-Za-z0-9]+)'/g)].map((match) => match[1])

const namesIn = (source) => [
  // <Icon name='x' /> and <Icon name={cond ? 'x' : 'y'} />
  ...[...source.matchAll(/<Icon\b[^>]*?\bname=(?:'([^']+)'|\{([^}]*)\})/g)].flatMap((match) => (match[1] ? [match[1]] : quoted(match[2]))),
  // { icon: 'x' } in a table of lines
  ...[...source.matchAll(/\bicon:\s*'([^']+)'/g)].map((match) => match[1]),
  // a name kept in a variable (the arrows of a right-to-left store)
  ...quoted(source).filter((name) => /^(chevron|arrow)[A-Z]/.test(name))
]

describe('the icons of the wallet and the offers pages', () => {
  it('reads the sources it should', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(10)
    const all = Object.values(sources).flatMap(namesIn)
    // the ones that were once missing from the registry
    expect(all).toEqual(expect.arrayContaining(['chevronUp', 'infoCircle', 'chevronLeft', 'check', 'gift']))
  })

  it('every name is in the registry', () => {
    const unknown = Object.entries(sources).flatMap(([file, source]) => namesIn(source).filter((name) => !(name in LUCIDE_ICON_REGISTRY)).map((name) => `${file}: ${name}`))
    expect(unknown).toEqual([])
  })
})
