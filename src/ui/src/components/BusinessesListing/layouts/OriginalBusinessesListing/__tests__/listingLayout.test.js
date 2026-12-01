import { afterEach, describe, expect, it } from 'vitest'
import { defaultTheme, themeWithValues } from '../../../../../styles/__tests__/themeTestUtils'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { businessListingLayout, groupShowcase } from '../listingLayout'

const withLayout = (layout) => themeWithValues((values) => {
  values.components.business_listing_page.base.layout = layout
})

describe('businessListingLayout', () => {
  it('the theme without a choice is the featured showcase', () => {
    expect(businessListingLayout(defaultTheme)).toBe('showcase')
    expect(businessListingLayout(withLayout('showcase'))).toBe('showcase')
  })

  it('a list or a grid a store saved is kept', () => {
    expect(businessListingLayout(withLayout('list'))).toBe('list')
    expect(businessListingLayout(withLayout('grid'))).toBe('grid')
  })

  it('a value it does not know, or none, is the showcase', () => {
    expect(businessListingLayout(withLayout('carousel'))).toBe('showcase')
    expect(businessListingLayout(withLayout(null))).toBe('showcase')
    expect(businessListingLayout(withLayout(undefined))).toBe('showcase')
  })

  // the engine completes a stored theme before the code reads it, so a value the code does not know never gets
  // here; the fallback is for a theme read as it is (nothing completed it), and is the default all the same
  const raw = (base) => ({ values: { components: { business_listing_page: { base } } } })

  it('read as it is, a theme without the key or with a value this code does not know is the showcase', () => {
    expect(businessListingLayout(raw({}))).toBe('showcase')
    expect(businessListingLayout(raw({ layout: 'carousel' }))).toBe('showcase')
    expect(businessListingLayout(raw({ layout: null }))).toBe('showcase')
    expect(businessListingLayout(raw({ layout: '' }))).toBe('showcase')
  })

  it('read as it is, a saved list or grid is kept', () => {
    expect(businessListingLayout(raw({ layout: 'list' }))).toBe('list')
    expect(businessListingLayout(raw({ layout: 'grid' }))).toBe('grid')
    expect(businessListingLayout(raw({ layout: 'showcase' }))).toBe('showcase')
  })

  it('the schema default and the fallback are the same design', () => {
    expect(schemaDefault('components.business_listing_page.base.layout')).toBe('showcase')
    expect(schemaOptions('components.business_listing_page.base.layout')).toEqual(['list', 'grid', 'showcase'])
  })
})

// Development only: `?listing_layout=` forces a design (the condition is `import.meta.env.DEV`, which the build
// replaces with false).
describe('the dev query parameter', () => {
  afterEach(() => window.history.replaceState({}, '', '/'))
  const at = (search) => window.history.replaceState({}, '', `/${search}`)

  it('forces each design over what the theme says', () => {
    for (const forced of ['list', 'grid', 'showcase']) {
      at(`?listing_layout=${forced}`)
      expect(businessListingLayout(withLayout('grid'))).toBe(forced)
      expect(businessListingLayout(withLayout('showcase'))).toBe(forced)
    }
  })

  it('a value it does not know is ignored: the theme decides', () => {
    at('?listing_layout=carousel')
    expect(businessListingLayout(withLayout('showcase'))).toBe('showcase')
    expect(businessListingLayout(withLayout(null))).toBe('showcase')
  })

  it('without the parameter the theme decides', () => {
    at('')
    expect(businessListingLayout(withLayout('grid'))).toBe('grid')
  })
})

const store = (id, extra = {}) => ({ id, name: `Store ${id}`, open: true, featured: false, ...extra })
const ids = (list) => list.map((business) => business.id)

describe('groupShowcase', () => {
  it('two pages of the API in one list: the first featured open store is the hero, the rest keep the API order', () => {
    const page1 = [store(1), store(2, { open: false }), store(3, { featured: true }), store(4, { featured: true })]
    const page2 = [store(5, { open: false }), store(6), store(7, { featured: true, open: false })]
    const { hero, open, later } = groupShowcase([...page1, ...page2], { withHero: true })
    expect(hero.id).toBe(3)
    expect(ids(open)).toEqual([1, 4, 6])
    expect(ids(later)).toEqual([2, 5, 7])
  })

  it('without withHero there is no hero and the featured store stays in its group', () => {
    const { hero, open } = groupShowcase([store(1), store(2, { featured: true })])
    expect(hero).toBeNull()
    expect(ids(open)).toEqual([1, 2])
  })

  it('all closed: nothing open, no hero, all of them later', () => {
    const { hero, open, later } = groupShowcase([store(1, { open: false }), store(2, { open: false, featured: true })], { withHero: true })
    expect(hero).toBeNull()
    expect(open).toEqual([])
    expect(ids(later)).toEqual([1, 2])
  })

  it('no featured store: no hero', () => {
    const { hero, open } = groupShowcase([store(1), store(2)], { withHero: true })
    expect(hero).toBeNull()
    expect(ids(open)).toEqual([1, 2])
  })

  it('the only store is not the hero: it stays in its group', () => {
    const { hero, open } = groupShowcase([store(1, { featured: true })], { withHero: true })
    expect(hero).toBeNull()
    expect(ids(open)).toEqual([1])
  })

  it('a closed featured store is not the hero', () => {
    const { hero, later } = groupShowcase([store(1, { featured: true, open: false }), store(2)], { withHero: true })
    expect(hero).toBeNull()
    expect(ids(later)).toEqual([1])
  })

  it('enabled: false counts as closed, even if open', () => {
    const { hero, open, later } = groupShowcase([store(1, { featured: true, enabled: false }), store(2, { enabled: true })], { withHero: true })
    expect(hero).toBeNull()
    expect(ids(open)).toEqual([2])
    expect(ids(later)).toEqual([1])
  })

  it('an empty or missing list is three empty groups', () => {
    expect(groupShowcase([], { withHero: true })).toEqual({ hero: null, open: [], later: [] })
    expect(groupShowcase(undefined)).toEqual({ hero: null, open: [], later: [] })
  })
})
