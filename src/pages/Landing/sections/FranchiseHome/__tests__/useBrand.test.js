import { describe, expect, it } from 'vitest'
import { mergeBrand } from '../useBrand'

const business = { name: 'Casa Lupita', description: 'Street tacos, made daily', about: 'Handmade corn tortillas.', logo: 'https://img.test/store-logo.png', header: 'https://img.test/store-header.jpg' }
const brand = { logo: 'https://img.test/brand-logo.png', cover: 'https://img.test/brand-cover.jpg', headline: 'Lupita Group', story: 'Three generations of tacos.' }
const empty = { logo: '', cover: '', headline: '', story: '' }

describe('mergeBrand: the brand\'s content over the main store\'s, field by field', () => {
  it('uses the brand\'s own content where the site wrote it', () => {
    expect(mergeBrand(brand, business, 'Taco Group')).toEqual({
      logo: 'https://img.test/brand-logo.png',
      cover: 'https://img.test/brand-cover.jpg',
      headline: 'Lupita Group',
      tagline: 'Street tacos, made daily',
      story: 'Three generations of tacos.',
      name: 'Taco Group'
    })
  })

  it('a site with no brand content at all is the main store\'s page (the headline is the site\'s name)', () => {
    expect(mergeBrand(empty, business, 'Taco Group')).toEqual({
      logo: 'https://img.test/store-logo.png',
      cover: 'https://img.test/store-header.jpg',
      headline: 'Taco Group',
      tagline: 'Street tacos, made daily',
      story: 'Handmade corn tortillas.',
      name: 'Taco Group'
    })
  })

  it('without the brand\'s content and the site\'s name the store\'s name is the headline and the name', () => {
    expect(mergeBrand(empty, business, '')).toMatchObject({ headline: 'Casa Lupita', name: 'Casa Lupita' })
  })

  // each field falls back on its own: an empty one ('' is what the site stores for "not written") never hides the store's
  it.each([
    ['logo', { ...brand, logo: '' }, 'logo', 'https://img.test/store-logo.png'],
    ['cover', { ...brand, cover: '' }, 'cover', 'https://img.test/store-header.jpg'],
    ['headline', { ...brand, headline: '' }, 'headline', 'Taco Group'],
    ['story', { ...brand, story: '' }, 'story', 'Handmade corn tortillas.']
  ])('an empty %s falls back to the main store\'s, and the other fields keep the brand\'s', (_name, partial, field, expected) => {
    const merged = mergeBrand(partial, business, 'Taco Group')
    expect(merged[field]).toBe(expected)
    const others = Object.keys(brand).filter((key) => key !== field)
    others.forEach((key) => expect(merged[key]).toBe(brand[key]))
  })

  it('a blank text (spaces) is empty', () => {
    expect(mergeBrand({ ...brand, headline: '   ', story: '\n' }, business, 'Taco Group')).toMatchObject({ headline: 'Taco Group', story: 'Handmade corn tortillas.' })
  })

  it('the tagline is always the main store\'s description (the brand has no line of its own)', () => {
    expect(mergeBrand(brand, { ...business, description: '  ' }, 'x').tagline).toBe('')
    expect(mergeBrand(brand, business, 'x').tagline).toBe('Street tacos, made daily')
  })

  it('a main store that is not there (no stores, or its read failed) leaves what the site wrote and no broken field', () => {
    expect(mergeBrand(brand, null, 'Taco Group')).toEqual({ ...brand, tagline: '', name: 'Taco Group' })
    expect(mergeBrand(empty, null, '')).toEqual({ logo: '', cover: '', headline: '', tagline: '', story: '', name: '' })
    expect(mergeBrand(empty, { name: null, description: undefined }, '')).toMatchObject({ headline: '', tagline: '' })
  })
})
