import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { pageSections } from '../../../utils/themePages'
import { LandingPage } from '../index'
import { MODE_SECTIONS, TEMPLATE_SECTIONS } from '../templates/eager'
import { landingSections, registerSections } from '../templates'

// The marketplace's map brings its Header and no Footer (the app's footer stays under it).
vi.mock('../sections/marketplace', () => {
  const part = (key) => () => <div data-part={key}>{key}</div>
  return { default: { Header: part('Header'), hero: part('hero'), categories: part('categories'), app: part('app'), partner: part('partner') } }
})

// The designs' own maps (their real sections have their own tests), registered by templates/eager.js; a test swaps them
// with `registerSections` and gets them back.
const REAL = { classic: TEMPLATE_SECTIONS.classic, menu: TEMPLATE_SECTIONS.menu, magazine: TEMPLATE_SECTIONS.magazine }
// what is registered while a test runs: the skeletons below, which a test may change
const SWAPPED = {}

// The contract's example for each design: a component per key, no props. The menu design, the one a site that never
// chose paints, has plain names; the others carry theirs, so a test sees which design was painted.
// A one-store map has a header, hero, story, visit and footer; a franchise's, its header, footer, the main store's hero and story and the app.
const skeletonOf = (template) => {
  const part = (key) => () => <div data-part={template === 'menu' ? key : `${template}-${key}`}>{template === 'menu' ? key : `${template}-${key}`}</div>
  return {
    single_store: { Header: part('Header'), Footer: part('Footer'), hero: part('hero'), about: part('about'), visit: part('visit') },
    franchise: { Header: part('Header'), Footer: part('Footer'), hero: part('hero'), about: part('about'), app: part('app') }
  }
}

// A describe that paints the skeletons in place of the designs' real maps.
const withSkeletons = () => {
  beforeEach(() => { Object.keys(REAL).forEach((template) => { SWAPPED[template] = skeletonOf(template); registerSections(template, SWAPPED[template]) }) })
  afterEach(() => { Object.entries(REAL).forEach(([template, map]) => registerSections(template, map)) })
}

// A franchise home that is loaded as a chunk (the page asks for it the first time): the only test that does not have it registered.
vi.mock('../templates/mosaic', () => {
  const part = (key) => () => <div data-part={`mosaic-${key}`}>{key}</div>
  return { default: { franchise: { Header: part('Header'), hero: part('hero') } } }
})

const parts = (container) => Array.from(container.querySelectorAll('[data-part]')).map((el) => el.getAttribute('data-part'))

const landingTheme = (mode, sections) => themeWithValues((values) => {
  values.site.mode = mode
  if (sections) values.pages.landing = { footer: null, sections: sections.map(([key, visible]) => ({ key, visible })) }
  return values
})

describe('LandingPage (pages.landing)', () => {
  withSkeletons()

  it('a type with a map: its header, the sections the map has in the theme\'s order, its footer', () => {
    const { container } = renderWithProviders(<LandingPage />, { theme: landingTheme('single_store') })
    const visibleKeys = pageSections({}, 'landing').filter((s) => s.visible).map((s) => s.key)
    expect(parts(container)).toEqual(['Header', ...visibleKeys.filter((key) => ['hero', 'about', 'visit'].includes(key)), 'Footer'])
    expect(parts(container)[1]).toBe('hero')
  })

  it('the header comes before <main> and the footer after it', () => {
    const { container } = renderWithProviders(<LandingPage />, { theme: landingTheme('single_store') })
    const main = container.querySelector('main')
    expect(main.compareDocumentPosition(container.querySelector('[data-part=Header]')) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
    expect(main.compareDocumentPosition(container.querySelector('[data-part=Footer]')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(main.querySelector('[data-part=Header], [data-part=Footer]')).toBeNull()
  })

  it('the theme\'s order and hidden sections; a section the map lacks paints nothing, no empty box', () => {
    const theme = landingTheme('single_store', [['hero', true], ['visit', true], ['about', false], ['featured', true], ['gallery', true]])
    const { container } = renderWithProviders(<LandingPage />, { theme })
    expect(parts(container)).toEqual(['Header', 'hero', 'visit', 'Footer'])
    expect(container.querySelectorAll('section')).toHaveLength(0)
  })

  it('a marketplace: its own map, with its header and the app section, and no footer of its own', () => {
    const theme = landingTheme('marketplace', [['hero', true], ['about', true], ['categories', true], ['app', true], ['partner', false]])
    const { container } = renderWithProviders(<LandingPage />, { theme })
    expect(parts(container)).toEqual(['Header', 'hero', 'categories', 'app'])
  })

  it('a franchise: its own map, with its header and footer', () => {
    const theme = landingTheme('franchise', [['hero', true], ['services', true], ['about', true], ['visit', true], ['app', true]])
    const { container } = renderWithProviders(<LandingPage />, { theme })
    expect(parts(container)).toEqual(['Header', 'hero', 'about', 'app', 'Footer'])
  })

  it('a type without a map: an empty <main>, no header or footer', () => {
    delete SWAPPED.menu.franchise
    const { container } = renderWithProviders(<LandingPage />, { theme: landingTheme('franchise') })
    expect(container.querySelector('main')).not.toBeNull()
    expect(container.querySelector('main').children).toHaveLength(0)
    expect(parts(container)).toEqual([])
  })
})

const chosen = (mode, template) => themeWithValues((values) => {
  values.site.mode = mode
  if (template) values.components.landing.base.template = template
  return values
})

describe('the design of the page (components.landing.base.template)', () => {
  withSkeletons()

  it('a site that never chose one paints the menu design', () => {
    expect(landingSections(chosen('single_store'))).toBe(SWAPPED.menu.single_store)
    expect(landingSections(chosen('franchise'))).toBe(SWAPPED.menu.franchise)
  })

  it.each(['classic', 'menu', 'magazine'])('the chosen design, %s, for each site type', (template) => {
    expect(landingSections(chosen('single_store', template))).toBe(SWAPPED[template].single_store)
    expect(landingSections(chosen('franchise', template))).toBe(SWAPPED[template].franchise)
  })

  it('every design has a map for each type, with the page\'s contract: components with no props', () => {
    ;['classic', 'menu', 'magazine'].forEach((template) => {
      ;['single_store', 'franchise'].forEach((mode) => {
        const map = REAL[template][mode]
        expect(map.hero).toBeTypeOf('function')
        expect(map.Header).toBeTypeOf('function')
        expect(map.Footer).toBeTypeOf('function')
        Object.entries(map).forEach(([, Part]) => expect(Part).toBeTypeOf('function'))
      })
    })
  })

  it('the marketplace has its own map whatever the design', () => {
    ;['classic', 'menu', 'magazine'].forEach((template) => expect(landingSections(chosen('marketplace', template))).toBe(MODE_SECTIONS.marketplace))
  })

  it('the page paints the map of the design chosen, with its header, sections, footer and order bar', () => {
    const part = (key) => () => <div data-part={key}>{key}</div>
    SWAPPED.magazine.single_store = { Header: part('Header'), Footer: part('Footer'), OrderBar: part('OrderBar'), hero: part('magazine-hero'), menu: part('menu') }
    const theme = themeWithValues((values) => {
      values.site.mode = 'single_store'
      values.components.landing.base.template = 'magazine'
      return values
    })
    const { container } = renderWithProviders(<LandingPage />, { theme })
    expect(parts(container)).toEqual(['Header', 'magazine-hero', 'menu', 'Footer', 'OrderBar'])
    // the order bar is outside <main>
    expect(container.querySelector('main').querySelector('[data-part=OrderBar]')).toBeNull()
  })

  it('a site that never chose one paints the menu design, and nothing of the others', () => {
    const { container } = renderWithProviders(<LandingPage />, { theme: landingTheme('single_store') })
    expect(parts(container)).toEqual(['Header', 'hero', 'about', 'visit', 'Footer'])
  })

  it('a franchise that never chose one paints the menu design too', () => {
    const { container } = renderWithProviders(<LandingPage />, { theme: landingTheme('franchise') })
    expect(parts(container)).toEqual(['Header', 'hero', 'about', 'app', 'Footer'])
  })

  it.each(['classic', 'magazine'])('the design the page does not choose is not painted: %s alone when it is chosen', (template) => {
    const theme = themeWithValues((values) => {
      values.site.mode = 'single_store'
      values.components.landing.base.template = template
      return values
    })
    const { container } = renderWithProviders(<LandingPage />, { theme })
    expect(parts(container)).toEqual(['Header', 'hero', 'about', 'visit', 'Footer'].map((key) => `${template}-${key}`))
  })
})

describe('the new sections of pages.landing (menu, deals)', () => {
  withSkeletons()

  const keys = (theme) => pageSections(theme, 'landing').map((section) => section.key)

  it('are in the schema after featured, visible, hideable and in the main block', () => {
    const sections = pageSections({}, 'landing')
    expect(sections.map((section) => section.key).slice(0, 5)).toEqual(['hero', 'featured', 'menu', 'deals', 'locations'])
    ;['menu', 'deals'].forEach((key) => expect(sections.find((section) => section.key === key)).toEqual({ key, group: 'main', visible: true }))
  })

  it('a site that saved its list before them receives them at their place, visible', () => {
    const saved = ['hero', 'about', 'featured', 'visit', 'services', 'gallery', 'reviews', 'locations'].map((key) => ({ key, visible: true }))
    const theme = themeWithValues((values) => {
      values.pages.landing = { footer: null, sections: saved }
      return values
    })
    const sections = pageSections(theme, 'landing')
    expect(sections.filter((section) => ['menu', 'deals'].includes(section.key))).toEqual([
      { key: 'menu', group: 'main', visible: true },
      { key: 'deals', group: 'main', visible: true }
    ])
    // the saved order of the others stands, the new ones take the places the default gives them in the block
    expect(keys(theme).filter((key) => !['menu', 'deals'].includes(key)).slice(0, 8)).toEqual(['hero', 'about', 'featured', 'visit', 'services', 'gallery', 'reviews', 'locations'])
    expect(keys(theme)).toEqual(expect.arrayContaining(['menu', 'deals']))
  })

  it('a site that hid them keeps them hidden; a section a design does not use paints nothing', () => {
    const theme = themeWithValues((values) => {
      values.site.mode = 'single_store'
      values.pages.landing = { footer: null, sections: [{ key: 'hero', visible: true }, { key: 'menu', visible: false }, { key: 'deals', visible: true }] }
      return values
    })
    expect(pageSections(theme, 'landing').filter((section) => ['menu', 'deals'].includes(section.key)).map((section) => [section.key, section.visible])).toEqual([['menu', false], ['deals', true]])
    // the skeleton has neither key in its map: no empty box for them
    const { container } = renderWithProviders(<LandingPage />, { theme })
    expect(container.querySelectorAll('section')).toHaveLength(0)
  })
})

describe('the design as a chunk of its own', () => {
  const mosaic = themeWithValues((values) => {
    values.site.mode = 'franchise'
    values.components.landing.base.franchise_home = 'mosaic'
    return values
  })
  afterEach(() => { document.getElementById('landing-ssr')?.remove() })

  it('keeps the server\'s markup until the design arrives, then paints it and takes the markup out', async () => {
    registerSections('mosaic', undefined)
    const server = document.body.appendChild(document.createElement('div'))
    server.id = 'landing-ssr'
    const { container, findByText } = renderWithProviders(<LandingPage />, { theme: mosaic })
    expect(document.getElementById('landing-ssr')).not.toBeNull()
    expect(parts(container)).toEqual([])
    await findByText('hero')
    expect(parts(container)).toEqual(['mosaic-Header', 'mosaic-hero'])
    expect(document.getElementById('landing-ssr')).toBeNull()
  })

  it('a design already loaded paints in the first render', () => {
    const { container } = renderWithProviders(<LandingPage />, { theme: mosaic })
    expect(parts(container)).toEqual(['mosaic-Header', 'mosaic-hero'])
  })
})
