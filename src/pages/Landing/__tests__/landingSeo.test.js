import { describe, expect, it } from 'vitest'
import { cityOf, cuisineOf, fillTemplate, landingSeo } from '../landingSeo'

const t = (_key, fallback) => fallback
const store = { name: 'Casa Lupita Tomball', locality: 'Tomball', types: [{ name: 'Mexican food' }] }
const menu = [{ id: 1, name: 'LUNCH SPECIAL', count: 9, dishes: [] }, { id: 2, name: 'TACOS 麵', count: 5, dishes: [] }, { id: 3, name: 'Sides', count: 2, dishes: [] }]
const args = { mode: 'single_store', name: 'Casa Lupita', business: store, menu, t }

describe('landingSeo', () => {
  it('the default templates: "Best <cuisine> in <city> | <Name>"', () => {
    expect(landingSeo(args)).toEqual({
      title: 'Best Mexican food in Tomball | Casa Lupita',
      description: 'Order Mexican food online from Casa Lupita in Tomball. See the menu, opening hours and how to get your order.'
    })
  })

  it('the owner\'s templates win, with their placeholders; a fixed text is a title too', () => {
    expect(landingSeo({ ...args, templates: { title: '{name}: {cuisine}', description: 'Come to {city}.' }, siteDescription: 'Ours.' }))
      .toEqual({ title: 'Casa Lupita: Mexican food', description: 'Come to Tomball.' })
    expect(landingSeo({ ...args, templates: { title: 'Casa Lupita since 1990' } }).title).toBe('Casa Lupita since 1990')
  })

  it('the site\'s own description comes before the default one', () => {
    expect(landingSeo({ ...args, siteDescription: ' Street tacos. ' }).description).toBe('Street tacos.')
  })

  it('a template that names something unknown is not used: never a gap', () => {
    const noCity = { ...args, business: { name: 'Casa Lupita', city: { name: 'Default city' } } }
    expect(landingSeo(noCity)).toEqual({ title: null, description: null })
    // the owner's falls to the default one, and that one to nothing
    expect(landingSeo({ ...noCity, templates: { title: 'Tacos in {city}' } }).title).toBeNull()
    expect(landingSeo({ ...args, templates: { title: 'Tacos in {town} {city}' } }).title).toBe('Tacos in {town} Tomball')
  })

  it('a franchise of several stores has no single city; a marketplace, neither city nor cuisine', () => {
    expect(landingSeo({ ...args, mode: 'franchise', stores: [{}, {}] }).title).toBeNull()
    expect(landingSeo({ ...args, mode: 'franchise', stores: [{}] }).title).toBe('Best Mexican food in Tomball | Casa Lupita')
    expect(landingSeo({ mode: 'marketplace', name: 'Eats', templates: { title: '{name} delivery' }, t })).toEqual({ title: 'Eats delivery', description: null })
  })

  it('the cuisine: the store\'s type or tag, else the menu\'s first section that names a food', () => {
    expect(cuisineOf({ types: [], tags: ['Sushi'] }, menu)).toBe('Sushi')
    expect(cuisineOf({}, menu)).toBe('Tacos')
    expect(cuisineOf({}, null)).toBe('')
  })

  it('the city: the address\'s, else the delivery city, never a placeholder', () => {
    expect(cityOf({ city_name: 'Katy', city: { name: 'Houston' } })).toBe('Katy')
    expect(cityOf({ city: { name: 'Houston' } })).toBe('Houston')
    expect(cityOf({ city: { name: 'Default city' } })).toBe('')
  })

  it('fillTemplate takes both spellings of a placeholder and an empty template is none', () => {
    expect(fillTemplate('_name_ / {name}', { name: '$& Co' })).toBe('$& Co / $& Co')
    expect(fillTemplate('  ', {})).toBeNull()
  })
})
