import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'

const { findNonLiteralTCalls, checkNonLiteralTCalls } = createRequire(import.meta.url)('../../../../i18n/scanKeys.cjs')

// i18n:verify fails on a t(<not a literal>) that is not listed with a reason
describe('guard for t(<not a literal>)', () => {
  it('finds the calls that build their key at run time', () => {
    const src = [
      "const a = t(tax.name.toUpperCase().replace(/ /g, '_'), tax.name)", // what TaxBillRows did
      't(toLangKey(fee?.name), fee?.name)',
      // eslint-disable-next-line no-template-curly-in-string
      't(`BUSINESS_TYPE_${type.name}`, type.name)',
      "t('DAY' + n)",
      't(...ORDER_TYPE_LABELS[type])'
    ].join('\n')
    expect(findNonLiteralTCalls(src).map(c => c.line)).toEqual([1, 2, 3, 4, 5])
  })

  it('sees the optional call t?.( like t(, spaced or on a prop', () => {
    const src = [
      't?.(tax.name, tax.name)',
      't ?. (tax.name, tax.name)',
      'props.t?.(fee.name)',
      'props.t(fee.name)'
    ].join('\n')
    expect(findNonLiteralTCalls(src).map(c => c.line)).toEqual([1, 2, 3, 4])
    expect(findNonLiteralTCalls("t?.('ADD_TO_CART', 'Add to cart')")).toEqual([])
  })

  it('lets literal keys, comments and the label rule through', () => {
    const src = [
      "t('ADD_TO_CART', 'Add to cart')",
      't("ADD_TO_CART")',
      't(`ADD_TO_CART`, `Add to cart`)',
      '// t(key, fallback) is how it reads',
      ' * `t(key)` in a doc comment',
      'a text with t() in it',
      'labelFromApi(t, tax.name)'
    ].join('\n')
    expect(findNonLiteralTCalls(src)).toEqual([])
  })

  it('fails a file with more calls than listed, or not listed, and passes a justified one', () => {
    const calls = [
      { file: 'src/a.js', line: 1, text: 'key, x)' },
      { file: 'src/a.js', line: 2, text: 'key, y)' },
      { file: 'src/b.js', line: 7, text: 'name, n)' }
    ]
    const errors = checkNonLiteralTCalls(calls, { 'src/a.js': { count: 2, reason: 'a closed table' } })
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('src/b.js')
    expect(errors[0]).toContain('labelFromApi')
    expect(checkNonLiteralTCalls(calls, { 'src/a.js': { count: 1, reason: 'a closed table' }, 'src/b.js': { count: 1, reason: 'x' } }))
      .toHaveLength(1)
    // a listed file with no reason is not justified
    expect(checkNonLiteralTCalls([calls[2]], { 'src/b.js': { count: 1, reason: '' } })).toHaveLength(1)
  })
})
