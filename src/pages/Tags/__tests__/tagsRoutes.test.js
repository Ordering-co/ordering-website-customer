import { describe, expect, it } from 'vitest'
import { tagCategories, tagPath, tagSeo, tagSlug, tagsRoute } from '../tagsRoutes'

const dish = (id, name) => ({ id, name, price: 10, image: null })
const t = (_key, fallback) => fallback

describe('tagsRoute', () => {
  it('reads /tags/<slug>, decoded, with or without a trailing slash', () => {
    expect(tagsRoute('/tags/ramen')).toBe('ramen')
    expect(tagsRoute('/tags/ramen/')).toBe('ramen')
    expect(tagsRoute('/tags/%E9%BA%B5%E9%A1%9E')).toBe('麵類')
  })

  it('is no other path: the index, a deeper path, another prefix or a malformed escape', () => {
    for (const path of ['/tags', '/tags/', '/tags/a/b', '/tag/a', '/store/tags/a', '/tags/%']) expect(tagsRoute(path)).toBeNull()
  })
})

describe('tagSlug', () => {
  it('is readable: lower case, hyphens, no accents, no suffix in another script', () => {
    expect(tagSlug('Ramen')).toBe('ramen')
    expect(tagSlug('UDON & NOODLES 麵')).toBe('udon-noodles')
    expect(tagSlug('Café Crème!')).toBe('cafe-creme')
    expect(tagSlug('  Rice  Bowls / Donburi ')).toBe('rice-bowls-donburi')
  })

  it('keeps a name that has only letters of another script, and is empty for a name with none', () => {
    expect(tagSlug('麵類')).toBe('麵類')
    expect(tagSlug('!!!')).toBe('')
  })
})

describe('tagCategories', () => {
  it('one page per category with dishes, in the menu\'s order; none for one without dishes', () => {
    const menu = [
      { id: 1, name: 'Ramen', dishes: [dish(1, 'Tonkotsu')] },
      { id: 2, name: 'Empty', dishes: [] },
      { id: 3, name: 'Sides', dishes: [dish(2, 'Gyoza')] }
    ]
    expect(tagCategories(menu).map(({ slug }) => slug)).toEqual(['ramen', 'sides'])
  })

  it('a repeated or empty slug takes the id, so no two pages share an address', () => {
    const menu = [
      { id: 1, name: 'Ramen', dishes: [dish(1, 'A')] },
      { id: 2, name: 'RAMEN', dishes: [dish(2, 'B')] },
      { id: 3, name: '!!!', dishes: [dish(3, 'C')] }
    ]
    expect(tagCategories(menu).map(({ slug }) => slug)).toEqual(['ramen', 'ramen-2', 'category-3'])
  })

  it('nothing for a menu that is not a list', () => {
    expect(tagCategories(null)).toEqual([])
    expect(tagCategories(undefined)).toEqual([])
  })
})

describe('tagPath', () => {
  it('encodes the slug', () => {
    expect(tagPath('ramen')).toBe('/tags/ramen')
    expect(tagPath('麵類')).toBe('/tags/%E9%BA%B5%E9%A1%9E')
  })
})

describe('tagSeo', () => {
  const category = { id: 1, name: 'UDON & NOODLES 麵', dishes: [dish(1, 'Kake'), dish(2, 'Curry'), dish(3, 'Tempura')] }
  const business = { name: 'Demo Kitchen', locality: 'Brooklyn' }
  const base = { category, name: 'Demo Kitchen', business, oneStore: true, templates: {}, t }

  it('the home\'s default title and description, with the category where the cuisine goes', () => {
    expect(tagSeo(base)).toEqual({
      title: 'Best Udon & noodles in Brooklyn | Demo Kitchen',
      description: 'Order Udon & noodles online from Demo Kitchen in Brooklyn. See the menu, opening hours and how to get your order.'
    })
  })

  it('the owner\'s template when it names the category', () => {
    const seo = tagSeo({ ...base, templates: { title: '{cuisine} delivered in {city} - {name}', description: 'Our {cuisine}, made in {city}.' } })
    expect(seo).toEqual({ title: 'Udon & noodles delivered in Brooklyn - Demo Kitchen', description: 'Our Udon & noodles, made in Brooklyn.' })
  })

  it('a template that does not name the category would repeat on every page: the default stands in', () => {
    const seo = tagSeo({ ...base, templates: { title: '{name} since 1990', description: 'The best of {city}' } })
    expect(seo.title).toBe('Best Udon & noodles in Brooklyn | Demo Kitchen')
    expect(seo.description).toMatch(/^Order Udon & noodles online/)
  })

  it('without a city (a franchise of several stores) there is no gap: "<category> · <site>" and the first dishes', () => {
    expect(tagSeo({ ...base, oneStore: false })).toEqual({
      title: 'Udon & noodles · Demo Kitchen',
      description: 'Udon & noodles · Demo Kitchen. Kake, Curry, and Tempura.'
    })
  })
})
