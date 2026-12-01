import { describe, expect, it } from 'vitest'
import { menuDescription, ownedDescription, storeDescription } from '../../../worker/landingDescription.js'

const t = (_key, fallback) => fallback
const menu = [
  { id: 1, name: 'LUNCH SPECIAL', count: 1, dishes: [{ id: 1, name: 'a' }] },
  { id: 2, name: 'DONBURI 丼', count: 1, dishes: [{ id: 2, name: 'b' }] },
  { id: 3, name: 'Udon & noodles', count: 1, dishes: [{ id: 3, name: 'c' }] }
]

describe('worker/landingDescription', () => {
  it('the SEO API\'s default text is not the owner\'s description; any other is', () => {
    expect(ownedDescription(' Online Ordering ')).toBeNull()
    expect(ownedDescription('online ordering')).toBeNull()
    expect(ownedDescription('  ')).toBeNull()
    expect(ownedDescription(undefined)).toBeNull()
    expect(ownedDescription('Online ordering for Casa Lupita')).toBe('Online ordering for Casa Lupita')
  })

  it('the store\'s own description (else its about) on a one-store home only', () => {
    const business = { description: ' Soul-warming\n nabe. ', about: 'About' }
    expect(storeDescription({ mode: 'single_store', business })).toBe('Soul-warming nabe.')
    expect(storeDescription({ mode: 'single_store', business: { about: 'About' } })).toBe('About')
    expect(storeDescription({ mode: 'single_store', business: {} })).toBeNull()
    expect(storeDescription({ mode: 'franchise', business, franchiseBusinesses: [{}] })).toBe('Soul-warming nabe.')
    expect(storeDescription({ mode: 'franchise', business, franchiseBusinesses: [{}, {}] })).toBeNull()
    expect(storeDescription({ mode: 'marketplace', business })).toBeNull()
  })

  it('the menu\'s sections, as the FAQ says them', () => {
    expect(menuDescription({ name: 'Demo Kitchen', menu, language: 'en', t })).toBe('Demo Kitchen. The menu includes Lunch special, Donburi, and Udon & noodles.')
  })

  it('more than six sections: the first six, "among other sections"', () => {
    const many = Array.from({ length: 8 }, (_, index) => ({ id: index, name: `Section ${index}`, count: 1, dishes: [{ id: index, name: 'x' }] }))
    const text = menuDescription({ name: 'Eats', menu: many, language: 'en', t })
    expect(text).toContain('Section 5')
    expect(text).not.toContain('Section 6')
    expect(text).toContain('among other sections')
  })

  it('no name or no sections: nothing, never a gap', () => {
    expect(menuDescription({ name: '', menu, language: 'en', t })).toBeNull()
    expect(menuDescription({ name: 'Eats', menu: [], language: 'en', t })).toBeNull()
    expect(menuDescription({ name: 'Eats', menu: null, language: 'en', t })).toBeNull()
  })
})
