import { describe, expect, it } from 'vitest'
import {
  SCHEMA,
  isNodeSchema,
  schemaDefault,
  schemaEntry,
  schemaInherits,
  schemaKeys,
  schemaOptions
} from '../themeSchema'
import { kindOfType, pathSegments, readEntry, tupleSchema } from '../themeSchemaReader'
import COMPILED from '../../theme.compiled.json'
import FULL_SCHEMA from '../../../product.schema.json'

// The same small schema in both formats (api-core docs/THEMES_V2_SCHEMA_FORMAT.md).
const NODES = {
  $schema: 'urn:ordering:theme-schema:1',
  product_type: 'demo',
  version: '1.0',
  format: 2,
  platforms: ['mobile_web'],
  editor: { sections: [{ key: 'colors' }] },
  tokens: {
    color: {
      $type: 'color',
      primary: { $value: '#2C7BE5', $extensions: { 'co.ordering.editor': { control: 'color' } } }
    },
    typography: { $type: 'typography', body: { $value: { size: 14, line: 1.71, weight: 400 } } },
    motion: { $type: 'duration', fast: { $value: 120 } },
    border_style: {
      radius: { $type: 'option', $value: 'md', $extensions: { 'co.ordering': { options: ['none', 'md'] } } }
    }
  },
  components: {
    card: {
      base: {
        radius: { $type: 'dimension', $value: '{radius.md}', $extensions: { 'co.ordering': { scale: 'radius', follows: 'radius' } } },
        padding: { $type: 'dimension', $value: '{space.md}', $extensions: { 'co.ordering': { scale: 'space' } } },
        speed: { $type: 'duration', $value: '{motion.fast}' },
        title: { $type: 'typography', $value: '{typography.body}' },
        title_role: { $type: 'fontRole', $value: 'heading' },
        animated: { $type: 'boolean', $value: false },
        gap: { $type: 'dimension', $value: 8 },
        layout: { $type: 'layout', $value: 'list', $extensions: { 'co.ordering': { options: ['list', 'grid'] } } }
      },
      variants: {
        default: {
          shadow: { $type: 'shadow', $value: '{shadow.sm}', $extensions: { 'co.ordering': { follows: 'shadow' } } },
          states: { hover: { shadow: { $type: 'shadow', $value: '{shadow.md}' } } }
        }
      },
      scope: { button: {} },
      platforms: { mobile_web: { radius: { $type: 'dimension', $value: '{radius.none}', $extensions: { 'co.ordering': { scale: 'radius' } } } } }
    },
    offer_card: {
      $extensions: { 'co.ordering': { inherits: 'card' } },
      base: { color: { $type: 'role', $value: '{main}' } },
      slots: { action: { $type: 'slot', $value: { component: 'button', size: 'md' } } }
    }
  },
  visibility: {
    $type: 'boolean',
    footer: { $value: true },
    'business.header.info': { $value: false }
  },
  images: {
    $type: 'image',
    logotype: { $value: '', $extensions: { 'co.ordering': { formats: ['png', 'svg'], hints: { size: [600, 180] } } } }
  },
  pages: {
    home: {
      footer: { $type: 'boolean', $value: null },
      sections: { $type: 'sections', $value: [{ key: 'hero', visible: true, hideable: false, group: null }] }
    }
  },
  site: {
    mode: { $type: 'option', $value: 'marketplace', $extensions: { 'co.ordering': { options: ['marketplace', 'single_store'] } } },
    franchise_id: { $type: 'id', $value: null },
    third_party_code: { head: { $type: 'html', $value: '' } }
  }
}

const TUPLES = {
  product_type: 'demo',
  version: '1.0',
  format: 2,
  tokens: {
    color: { primary: '#2C7BE5' },
    typography: { body: { size: 14, line: 1.71, weight: 400 } },
    motion: { fast: 120 },
    border_style: { radius: 'md' }
  },
  components: {
    card: {
      base: {
        radius: ['radius', '{radius.md}'],
        padding: ['space', '{space.md}'],
        speed: ['motion', '{motion.fast}'],
        title: ['text', '{typography.body}'],
        title_role: ['font_role', 'heading'],
        animated: ['bool', false],
        gap: ['dimension', 8],
        layout: ['layout', 'list', ['list', 'grid']]
      },
      variants: {
        default: {
          shadow: ['shadow', '{shadow.sm}'],
          states: { hover: { shadow: ['shadow', '{shadow.md}'] } }
        }
      },
      scope: { button: {} },
      platforms: { mobile_web: { radius: ['radius', '{radius.none}'] } }
    },
    offer_card: {
      base: { color: ['role', '{main}'] },
      slots: { action: { component: 'button', size: 'md' } }
    }
  },
  inherits: { offer_card: 'card' },
  visibility: { footer: true, 'business.header.info': false },
  images: { logotype: ['', ['png', 'svg'], { size: [600, 180] }] },
  pages: {
    home: {
      footer: ['bool', null],
      sections: ['sections', [{ key: 'hero', visible: true, hideable: false, group: null }]]
    }
  },
  platforms: ['mobile_web'],
  site: {
    mode: ['option', 'marketplace', ['marketplace', 'single_store']],
    franchise_id: ['id', null],
    third_party_code: { head: ['html', ''] }
  }
}

const PATHS = [
  'components.card.base.radius',
  'components.card.base.padding',
  'components.card.base.speed',
  'components.card.base.title',
  'components.card.base.title_role',
  'components.card.base.animated',
  'components.card.base.gap',
  'components.card.base.layout',
  'components.card.variants.default.shadow',
  'components.card.variants.default.states.hover.shadow',
  'components.card.platforms.mobile_web.radius',
  'components.offer_card.base.color',
  'components.offer_card.slots.action',
  'visibility.footer',
  'visibility.business.header.info',
  'images.logotype',
  'pages.home.footer',
  'pages.home.sections',
  'site.mode',
  'site.franchise_id',
  'site.third_party_code.head'
]

const withoutFollows = (entry) => entry && { ...entry, follows: undefined }

describe('themeSchemaReader: both formats', () => {
  it('tells nodes from tuples, also for a part of a schema', () => {
    expect(isNodeSchema(NODES)).toBe(true)
    expect(isNodeSchema(TUPLES)).toBe(false)
    expect(isNodeSchema({ pages: NODES.pages })).toBe(true)
    expect(isNodeSchema({ pages: TUPLES.pages })).toBe(false)
    expect(isNodeSchema({ $schema: 'urn:other', pages: NODES.pages })).toBe(false)
    expect(isNodeSchema(null)).toBe(false)
  })

  it('gives the same entry in both formats', () => {
    PATHS.forEach((path) => {
      expect(withoutFollows(schemaEntry(path, NODES)), path).toEqual(schemaEntry(path, TUPLES))
      expect(schemaEntry(path, TUPLES), path).toBeDefined()
    })
  })

  it('normalizes the node types to the tuple kinds', () => {
    expect(schemaEntry('components.card.base.radius', NODES).type).toBe('radius')
    expect(schemaEntry('components.card.base.padding', NODES).type).toBe('space')
    expect(schemaEntry('components.card.base.speed', NODES).type).toBe('motion')
    expect(schemaEntry('components.card.base.title', NODES).type).toBe('text')
    expect(schemaEntry('components.card.base.title_role', NODES).type).toBe('font_role')
    expect(schemaEntry('components.card.base.animated', NODES).type).toBe('bool')
    expect(schemaEntry('components.card.base.gap', NODES).type).toBe('dimension')
    expect(kindOfType('slot')).toBe('slot')
    expect(kindOfType('font')).toBe('font')
    expect(kindOfType(undefined)).toBeUndefined()
  })

  it('takes the type of the group when the node has none', () => {
    expect(schemaEntry('visibility.footer', NODES).type).toBe('bool')
    expect(schemaEntry('images.logotype', NODES).type).toBe('image')
    expect(schemaEntry('tokens.color.primary', NODES)).toMatchObject({ type: 'color', value: '#2C7BE5' })
    expect(schemaEntry('tokens.motion.fast', NODES)).toMatchObject({ type: 'motion', value: 120 })
  })

  it('tokens: plain values in tuples (no type), nodes in nodes', () => {
    expect(schemaEntry('tokens.color.primary', TUPLES)).toMatchObject({ type: undefined, value: '#2C7BE5' })
    expect(schemaDefault('tokens.typography.body', TUPLES)).toEqual(schemaDefault('tokens.typography.body', NODES))
    expect(schemaOptions('tokens.border_style.radius', NODES)).toEqual(['none', 'md'])
  })

  it('reads options, formats, hints and follows', () => {
    expect(schemaOptions('site.mode', NODES)).toEqual(['marketplace', 'single_store'])
    expect(schemaOptions('site.mode', TUPLES)).toEqual(['marketplace', 'single_store'])
    expect(schemaOptions('components.card.base.radius', NODES)).toBeUndefined()
    expect(schemaEntry('images.logotype', NODES)).toMatchObject({ formats: ['png', 'svg'], hints: { size: [600, 180] } })
    expect(schemaEntry('components.card.base.radius', NODES).follows).toBe('radius')
    expect(schemaEntry('components.card.base.padding', NODES).follows).toBeUndefined()
  })

  it('a dotted key of visibility and images is one key; paths may be arrays', () => {
    expect(pathSegments('visibility.business.header.info')).toEqual(['visibility', 'business.header.info'])
    expect(pathSegments(['visibility', 'business.header.info'])).toEqual(['visibility', 'business.header.info'])
    expect(pathSegments('components.card.base')).toEqual(['components', 'card', 'base'])
    expect(schemaDefault(['visibility', 'business.header.info'], NODES)).toBe(false)
    expect(schemaDefault('visibility.business.header.info', TUPLES)).toBe(false)
  })

  it('a visibility key a platform shows otherwise: its platforms in the entry, api-core\'s tuple [default, null, platforms]', () => {
    const nodes = {
      $schema: 'urn:ordering:theme-schema:1',
      platforms: ['mobile_web'],
      visibility: {
        $type: 'boolean',
        footer: { $value: true },
        'business.header.logo': { $value: true, $extensions: { 'co.ordering': { platforms: { mobile_web: false } } } }
      }
    }
    const tuples = tupleSchema(nodes)
    expect(tuples.visibility).toEqual({ footer: true, 'business.header.logo': [true, null, { mobile_web: false }] })
    ;[nodes, tuples].forEach((schema) => {
      expect(schemaEntry('visibility.business.header.logo', schema)).toMatchObject({ type: 'bool', value: true, platforms: { mobile_web: false } })
      expect(schemaEntry('visibility.footer', schema).platforms).toBeUndefined()
    })
    // api-core's compiled tuple, with its version 1 path
    expect(schemaEntry('visibility.a', { visibility: { a: [false, 'x.hidden', { mobile_web: true }] } })).toMatchObject({ type: 'bool', value: false, platforms: { mobile_web: true } })
  })

  it('a group, a $ key or a missing path is no entry', () => {
    ;[NODES, TUPLES].forEach((schema) => {
      expect(schemaEntry('components.card.base', schema)).toBeUndefined()
      expect(schemaEntry('components.card.base.nope', schema)).toBeUndefined()
      expect(schemaEntry('visibility.nope', schema)).toBeUndefined()
      expect(schemaEntry('', schema)).toBeUndefined()
      expect(schemaDefault('nope.at.all', schema)).toBeUndefined()
    })
    expect(schemaEntry('tokens.color.$type', NODES)).toBeUndefined()
    expect(schemaEntry('components.card.base.radius.$value', NODES)).toBeUndefined()
  })

  it('lists the names of a group in the file\'s order, without $ keys', () => {
    ;[NODES, TUPLES].forEach((schema) => {
      expect(schemaKeys('components.card.base', schema)).toEqual(['radius', 'padding', 'speed', 'title', 'title_role', 'animated', 'gap', 'layout'])
      expect(schemaKeys('visibility', schema)).toEqual(['footer', 'business.header.info'])
      expect(schemaKeys('components.card.scope.button', schema)).toEqual([])
      expect(schemaKeys('components.card.base.radius', schema)).toEqual([])
      expect(schemaKeys('components.nope', schema)).toEqual([])
    })
    expect(schemaKeys('components', NODES)).toEqual(['card', 'offer_card'])
    expect(schemaKeys('tokens.color', NODES)).toEqual(['primary'])
  })

  it('reads what a component inherits', () => {
    expect(schemaInherits('offer_card', NODES)).toBe('card')
    expect(schemaInherits('offer_card', TUPLES)).toBe('card')
    expect(schemaInherits('card', NODES)).toBeUndefined()
    expect(schemaInherits('card', TUPLES)).toBeUndefined()
  })

  it('tupleSchema: the nodes as the tuples, with inherits and follows', () => {
    const tuples = tupleSchema(NODES)
    const { follows, ...rest } = tuples
    expect(rest).toEqual(TUPLES)
    expect(follows).toEqual({
      'components.card.base.radius': 'radius',
      'components.card.variants.default.shadow': 'shadow'
    })
    expect(tupleSchema(TUPLES)).toBe(TUPLES)
    expect(tupleSchema(NODES)).toBe(tuples)
  })
})

// Every node of a block of the real schema, as a path.
const nodePaths = (node, path, out = []) => {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return out
  if ('$value' in node) {
    out.push(path)
    return out
  }
  Object.keys(node).filter((key) => !key.startsWith('$')).forEach((key) => nodePaths(node[key], [...path, key], out))
  return out
}

describe('themeSchema: the repo\'s schema', () => {
  it('is in nodes, and the helpers read it by default', () => {
    expect(isNodeSchema()).toBe(true)
    expect(schemaDefault('site.mode')).toBe('marketplace')
    expect(schemaOptions('site.mode')).toEqual(['marketplace', 'single_store', 'franchise'])
    expect(schemaEntry('pages.home.footer')).toMatchObject({ type: 'bool', value: null })
    expect(schemaEntry('pages.home.sections').type).toBe('sections')
    expect(schemaEntry('visibility.footer')).toMatchObject({ type: 'bool', value: true })
    expect(schemaEntry('images.logotype')).toMatchObject({ type: 'image', value: '' })
    expect(schemaEntry('images.logotype').formats).toContain('svg')
    // the favicon only in the formats every browser shows in its tab (iconLinks types them)
    expect(schemaEntry('images.favicon').formats).toEqual(['png', 'svg', 'ico'])
    expect(schemaEntry('components.button.base.radius')).toMatchObject({ type: 'radius', value: '{radius.md}', follows: 'radius' })
    expect(schemaKeys('components.signup_page.base').length).toBeGreaterThan(0)
    expect(schemaInherits('business_card')).toBe('card')
  })

  it('every node is read with a type of the tuples, the same as its tuple (what the build bundles)', () => {
    const tuples = tupleSchema(SCHEMA)
    const kinds = new Set(['color', 'role', 'radius', 'size', 'icon', 'space', 'motion', 'opacity', 'number', 'text', 'font_role',
      'border', 'shadow', 'image', 'bool', 'option', 'layout', 'sections', 'string', 'html', 'id', 'slot', 'font', 'dimension'])
    ;['components', 'visibility', 'images', 'pages', 'site', 'tokens'].forEach((block) => {
      const paths = nodePaths(SCHEMA[block], [block])
      expect(paths.length, block).toBeGreaterThan(0)
      paths.forEach((path) => {
        const entry = readEntry(SCHEMA, path)
        expect(kinds.has(entry.type), `${path.join('.')}: ${entry.type}`).toBe(true)
        const tuple = readEntry(tuples, path)
        expect(tuple?.value, path.join('.')).toEqual(entry.value)
        if (block !== 'tokens') {
          expect(tuple.type, path.join('.')).toBe(entry.type)
          expect(tuple.options, path.join('.')).toEqual(entry.options)
        }
      })
    })
  })
})

describe('themeSchema: the background colors', () => {
  const color = SCHEMA.tokens.color
  const editor = (key) => color[key].$extensions['co.ordering.editor']

  it('the surfaces group has no raised surface (a menu is of the surface)', () => {
    const group = SCHEMA.editor.sections.flatMap((section) => section.groups || []).find((g) => g.key === 'surfaces')
    expect(group.paths).toEqual([
      'tokens.color.background', 'tokens.color.surface', 'tokens.color.surface_alt',
      'tokens.color.inverse_surface', 'tokens.color.on_inverse'
    ])
    expect(color.surface_raised).toBeUndefined()
    expect(schemaOptions('tokens.focus_ring.color')).not.toContain('surface_raised')
    expect(schemaDefault('components.menu.base.background')).toBe('{color.surface}')
  })

  it('on_overlay is the text on images, not paired with the overlay behind windows', () => {
    expect(editor('on_overlay').label).toEqual({ key: 'BUILDER_THEME_COLOR_ON_OVERLAY', default: 'Text on images' })
    expect(editor('on_overlay').pair).toBeUndefined()
  })
})

describe('themeSchema: Screen designs', () => {
  const { components } = COMPILED.values
  const section = SCHEMA.editor.sections.find((item) => item.key === 'screens')

  it('defines the effective website defaults in the compiled schema', () => {
    expect(COMPILED.version).toBe(FULL_SCHEMA.version)
    expect(components.product_modal.base.layout.$value).toBe('card')
    expect(components.product_modal.base.missing_choices.$value).toBe('jump')
    expect(components.header.base.scroll_behavior.$value).toBe('fixed')
    expect(components.account_invite.base.flow.$value).toBe('signup_form')
    // the store list's default is the featured showcase; list and grid stay selectable
    expect(components.business_listing_page.base.layout.$value).toBe('showcase')
    expect(schemaOptions('components.business_listing_page.base.layout')).toEqual(['list', 'grid', 'showcase'])
    const listing = FULL_SCHEMA.components.business_listing_page.base.layout.$extensions['co.ordering.editor']
    expect(listing.options.map((card) => [card.value, card.drawing])).toEqual([
      ['list', 'BusinessListing:list'],
      ['grid', 'BusinessListing:grid'],
      ['showcase', 'BusinessListing:showcase']
    ])
    expect(listing.options.map((card) => card.label.key)).toEqual([
      'BUILDER_THEME_SCREENS_LISTING_LAYOUT_LIST',
      'BUILDER_THEME_SCREENS_LISTING_LAYOUT_GRID',
      'BUILDER_THEME_SCREENS_LISTING_LAYOUT_SHOWCASE'
    ])
    expect(listing.options.map((card) => card.info.key)).toEqual([
      'BUILDER_THEME_SCREENS_LISTING_LAYOUT_LIST_HELP',
      'BUILDER_THEME_SCREENS_LISTING_LAYOUT_GRID_HELP',
      'BUILDER_THEME_SCREENS_LISTING_LAYOUT_SHOWCASE_HELP'
    ])
    expect(listing.options.map((card) => card.label.default)).toEqual(['Comparison list', 'Refined grid', 'Featured showcase'])
    expect(components.business_listing_page.base.closed_stores.$value).toBe('last')
    expect(components.business_listing_page.base.filters.$value).toBe('inline')
    expect(schemaDefault('components.business_listing_page.base.showcase_featured_badge')).toBe(true)
    // the store page's fourth design, after the three of 1.6.0, each card of the editor drawn
    // and the direct menu without the cart column is the default
    expect(components.store_page.base.template.$value).toBe('menu_index_no_cart')
    expect(schemaOptions('components.store_page.base.template')).toEqual(['menu_index', 'classic', 'showcase', 'menu_index_no_cart'])
    const cards = FULL_SCHEMA.components.store_page.base.template.$extensions['co.ordering.editor'].options
    expect(cards.map((card) => card.value)).toEqual(schemaOptions('components.store_page.base.template'))
    expect(cards.at(-1)).toMatchObject({ drawing: 'StorePage:menu_index_no_cart', label: { default: 'Direct menu, no cart column' } })
    // the home page of a Full Website has three designs, each card drawn, the menu first
    expect(components.landing.base.template.$value).toBe('menu')
    expect(schemaOptions('components.landing.base.template')).toEqual(['classic', 'menu', 'magazine'])
    const landing = FULL_SCHEMA.components.landing.base.template.$extensions['co.ordering.editor'].options
    expect(landing.map((card) => [card.value, card.drawing, card.label.default])).toEqual([
      ['classic', 'Landing:classic', 'Refined showcase'],
      ['menu', 'Landing:menu', 'The menu first'],
      ['magazine', 'Landing:magazine', 'Restaurant magazine']
    ])
  })

  // the order page's three designs, the first of the block, each card of the editor drawn
  it('the order page has three designs, the status and receipt one by default', () => {
    expect(components.order_details.base.template.$value).toBe('receipt')
    expect(schemaOptions('components.order_details.base.template')).toEqual(['receipt', 'classic', 'live'])
    const cards = FULL_SCHEMA.components.order_details.base.template.$extensions['co.ordering.editor'].options
    expect(cards.map((card) => card.value)).toEqual(schemaOptions('components.order_details.base.template'))
    expect(cards.map((card) => card.drawing)).toEqual(['OrderDetails:receipt', 'OrderDetails:classic', 'OrderDetails:live'])
    expect(FULL_SCHEMA.components.order_details.base.template.$extensions['co.ordering.editor']).toMatchObject({ control: 'cards', order: 1 })
  })

  // the checkout's three designs, two steps by default, each card of the editor drawn
  it('has the checkout template, two steps by default, each card drawn and the key in the reset', () => {
    expect(components.checkout.base.template.$value).toBe('classic')
    expect(schemaOptions('components.checkout.base.template')).toEqual(['classic', 'single_page', 'steps'])
    const editor = FULL_SCHEMA.components.checkout.base.template.$extensions['co.ordering.editor']
    expect(editor).toMatchObject({ control: 'cards' })
    expect(editor.options.map((card) => card.value)).toEqual(schemaOptions('components.checkout.base.template'))
    expect(editor.options.map((card) => card.drawing)).toEqual(['Checkout:classic', 'Checkout:single_page', 'Checkout:steps'])
    expect(section.reset).toContain('components.checkout.base.template')
  })

  // the profile's two designs (the account sheet by default) and the address list's two (the list by default)
  it('has the profile and address list templates, each card drawn and the keys in the reset', () => {
    expect(components.profile.base.template.$value).toBe('record')
    expect(schemaOptions('components.profile.base.template')).toEqual(['classic', 'record'])
    expect(components.address_list.base.template.$value).toBe('classic')
    expect(schemaOptions('components.address_list.base.template')).toEqual(['classic', 'map_list'])
    const profile = FULL_SCHEMA.components.profile.base.template.$extensions['co.ordering.editor']
    const addresses = FULL_SCHEMA.components.address_list.base.template.$extensions['co.ordering.editor']
    expect(profile).toMatchObject({ control: 'cards', order: 0 })
    expect(addresses).toMatchObject({ control: 'cards', order: 0 })
    expect(profile.options.map((card) => card.drawing)).toEqual(['Profile:classic', 'Profile:record'])
    expect(addresses.options.map((card) => card.drawing)).toEqual(['AddressList:classic', 'AddressList:map_list'])
    // the address list keeps its layout (where it opens), after the template
    expect(components.address_list.base.layout.$value).toBe('popover')
    expect(schemaOptions('components.address_list.base.layout')).toEqual(['popover', 'new_page'])
    expect(section.reset).toEqual(expect.arrayContaining(['components.profile.base.template', 'components.address_list.base.template']))
  })

  // how customers sign in and sign up, the access page by default and the window of today selectable
  it('has the access template, each card drawn and the key in the reset', () => {
    expect(components.auth_page.base.template.$value).toBe('page')
    expect(schemaOptions('components.auth_page.base.template')).toEqual(['classic', 'page'])
    const access = FULL_SCHEMA.components.auth_page.base.template.$extensions['co.ordering.editor']
    expect(access).toMatchObject({ control: 'cards', order: 0 })
    expect(access.options.map((card) => card.drawing)).toEqual(['AuthPage:classic', 'AuthPage:page'])
    expect(section.reset).toContain('components.auth_page.base.template')
  })

  // the saved cards' two designs (the clear list by default) and the sessions' two (this device and the others by default)
  it('has the saved cards and sessions templates, each card drawn and the keys in the reset', () => {
    expect(components.saved_cards.base.template.$value).toBe('list')
    expect(schemaOptions('components.saved_cards.base.template')).toEqual(['list', 'wallet'])
    expect(components.sessions.base.template.$value).toBe('device')
    expect(schemaOptions('components.sessions.base.template')).toEqual(['list', 'device'])
    const cards = FULL_SCHEMA.components.saved_cards.base.template.$extensions['co.ordering.editor']
    const sessions = FULL_SCHEMA.components.sessions.base.template.$extensions['co.ordering.editor']
    expect(cards).toMatchObject({ control: 'cards', order: 0 })
    expect(sessions).toMatchObject({ control: 'cards', order: 0 })
    expect(cards.options.map((card) => card.drawing)).toEqual(['SavedCards:list', 'SavedCards:wallet'])
    expect(sessions.options.map((card) => card.drawing)).toEqual(['Sessions:list', 'Sessions:device'])
    expect(section.reset).toEqual(expect.arrayContaining(['components.saved_cards.base.template', 'components.sessions.base.template']))
  })

  // the favorites page's two designs (sections by default) and the search's two (dishes and stores by default)
  it('has the favorites and business search templates, each card drawn and the keys in the reset', () => {
    expect(components.favorites.base.template.$value).toBe('sections')
    expect(schemaOptions('components.favorites.base.template')).toEqual(['classic', 'sections'])
    expect(components.business_search.base.template.$value).toBe('dishes')
    expect(schemaOptions('components.business_search.base.template')).toEqual(['classic', 'dishes'])
    const favorites = FULL_SCHEMA.components.favorites.base.template.$extensions['co.ordering.editor']
    const search = FULL_SCHEMA.components.business_search.base.template.$extensions['co.ordering.editor']
    expect(favorites).toMatchObject({ control: 'cards', order: 0 })
    expect(search).toMatchObject({ control: 'cards', order: 0 })
    expect(favorites.options.map((card) => card.drawing)).toEqual(['Favorites:classic', 'Favorites:sections'])
    expect(search.options.map((card) => card.drawing)).toEqual(['BusinessSearch:classic', 'BusinessSearch:dishes'])
    expect(section.reset).toEqual(expect.arrayContaining(['components.favorites.base.template', 'components.business_search.base.template']))
  })

  // Verification (checklist by default) and New password (link check by default), each card drawn
  it('has the Verification and New password templates, each card drawn and the keys in the reset', () => {
    expect(components.user_verification.base.template.$value).toBe('checklist')
    expect(schemaOptions('components.user_verification.base.template')).toEqual(['classic', 'checklist'])
    expect(components.reset_password.base.template.$value).toBe('link_check')
    expect(schemaOptions('components.reset_password.base.template')).toEqual(['classic', 'link_check'])
    const verification = FULL_SCHEMA.components.user_verification.base.template.$extensions['co.ordering.editor']
    const reset = FULL_SCHEMA.components.reset_password.base.template.$extensions['co.ordering.editor']
    expect(verification).toMatchObject({ control: 'cards', order: 0 })
    expect(reset).toMatchObject({ control: 'cards', order: 0 })
    expect(verification.options.map((card) => card.drawing)).toEqual(['UserVerification:classic', 'UserVerification:checklist'])
    expect(reset.options.map((card) => card.drawing)).toEqual(['ResetPassword:classic', 'ResetPassword:link_check'])
    // the page's banner settings stay beside the template
    expect(Object.keys(components.reset_password.base)).toEqual(expect.arrayContaining(['template', 'background', 'color', 'text']))
    expect(section.reset).toEqual(expect.arrayContaining(['components.user_verification.base.template', 'components.reset_password.base.template']))
  })

  // My orders (Now and history by default) and Messages (Chat with the order by default), each card drawn
  it('has the My orders and Messages templates, each card drawn and the keys in the reset', () => {
    expect(components.orders_page.base.template.$value).toBe('timeline')
    expect(schemaOptions('components.orders_page.base.template')).toEqual(['classic', 'timeline'])
    expect(components.messages_page.base.template.$value).toBe('context')
    expect(schemaOptions('components.messages_page.base.template')).toEqual(['classic', 'context'])
    const orders = FULL_SCHEMA.components.orders_page.base.template.$extensions['co.ordering.editor']
    const messages = FULL_SCHEMA.components.messages_page.base.template.$extensions['co.ordering.editor']
    expect(orders).toMatchObject({ control: 'cards', order: 0 })
    expect(messages).toMatchObject({ control: 'cards', order: 0 })
    expect(orders.options.map((card) => card.drawing)).toEqual(['MyOrders:classic', 'MyOrders:timeline'])
    expect(messages.options.map((card) => card.drawing)).toEqual(['Messages:classic', 'Messages:context'])
    // the divider keeps its place after the template
    expect(components.orders_page.base.divider.$value).toBe('band')
    expect(section.reset).toEqual(expect.arrayContaining(['components.orders_page.base.template', 'components.messages_page.base.template']))
  })

  // the chat's quick messages are shown unless a theme hides them
  it('shows the quick messages of the chat by default', () => {
    expect(schemaDefault('visibility.messages.quick_messages')).toBe(true)
  })

  // the wallet's two designs (all in one page by default) and the promotions' two (coupons by default)
  it('has the wallet and promotions templates, each card drawn and the keys in the reset', () => {
    expect(components.wallets.base.template.$value).toBe('single_page')
    expect(schemaOptions('components.wallets.base.template')).toEqual(['classic', 'single_page'])
    expect(components.promotions.base.template.$value).toBe('coupon')
    expect(schemaOptions('components.promotions.base.template')).toEqual(['classic', 'coupon'])
    const wallets = FULL_SCHEMA.components.wallets.base.template.$extensions['co.ordering.editor']
    const promotions = FULL_SCHEMA.components.promotions.base.template.$extensions['co.ordering.editor']
    expect(wallets).toMatchObject({ control: 'cards', order: 0 })
    expect(promotions).toMatchObject({ control: 'cards', order: 0 })
    expect(wallets.options.map((card) => card.drawing)).toEqual(['Wallets:classic', 'Wallets:single_page'])
    expect(promotions.options.map((card) => card.drawing)).toEqual(['Promotions:classic', 'Promotions:coupon'])
    expect(section.reset).toEqual(expect.arrayContaining(['components.wallets.base.template', 'components.promotions.base.template']))
  })

  // the home's three designs (the banner by default), each card of the editor drawn
  it('has the home template, the banner by default, each card drawn and the key in the reset', () => {
    expect(components.home_hero.base.template.$value).toBe('hero')
    expect(schemaOptions('components.home_hero.base.template')).toEqual(['hero', 'nearby', 'explore'])
    const editor = FULL_SCHEMA.components.home_hero.base.template.$extensions['co.ordering.editor']
    expect(editor).toMatchObject({ control: 'cards', order: 0 })
    expect(editor.options.map((card) => card.value)).toEqual(schemaOptions('components.home_hero.base.template'))
    expect(editor.options.map((card) => card.drawing)).toEqual(['HomeHero:hero', 'HomeHero:nearby', 'HomeHero:explore'])
    expect(section.reset).toContain('components.home_hero.base.template')
  })

  it('centers the home banner by default (only home_hero reads these two)', () => {
    expect(components.home_hero.base.title_align.$value).toBe('center')
    expect(components.home_hero.base.content_align.$value).toBe('center')
  })

  it('has the store types section of the home, visible and under the banner, and an empty content title', () => {
    const sections = FULL_SCHEMA.pages.home.sections.$value
    expect(sections.map((item) => item.key)).toEqual(['hero', 'login_account', 'business_types', 'custom_order_banner', 'content', 'promo_banners'])
    expect(sections.find((item) => item.key === 'business_types')).toEqual({ key: 'business_types', visible: true, hideable: true, group: 'main' })
    expect(COMPILED.values.site.home_title.$value).toBe('')
  })

  it('has its editor section under Website, with a group of paths for each screen and none of components', () => {
    expect(section.parent).toBe('website')
    expect(section.groups.map((group) => [group.key, group.paths])).toEqual([
      ['product_modal', ['components.product_modal.base.layout', 'components.product_modal.base.missing_choices']],
      ['header', ['components.header.base.scroll_behavior']],
      ['account_invite', ['components.account_invite.base.flow']],
      ['access', ['components.auth_page.base.template']],
      ['business_listing', [
        'components.business_listing_page.base.layout',
        'components.business_listing_page.base.closed_stores',
        'components.business_listing_page.base.filters',
        'components.business_listing_page.base.showcase_featured_badge'
      ]],
      ['store_page', ['components.store_page.base.template']],
      ['landing', [
        'components.landing.base.template',
        'components.landing.base.order_bar',
        'components.landing.base.classic_title_size',
        'components.landing.base.classic_section_space',
        'components.landing.base.menu_title_size',
        'components.landing.base.menu_hero_media',
        'components.landing.base.menu_dishes_per_category',
        'components.landing.base.magazine_display_size',
        'components.landing.base.magazine_letter_spacing',
        'components.landing.base.magazine_dish_ticker',
        'components.landing.base.hero_style',
        'components.landing.base.hero_video_url',
        'components.landing.base.show_name_with_logo'
      ]],
      ['franchise_home', ['components.landing.base.franchise_home']],
      ['store_selector', ['components.store_selector.base.layout']],
      ['order_details', ['components.order_details.base.template']],
      ['checkout', ['components.checkout.base.template']],
      ['profile', ['components.profile.base.template']],
      ['address_list', ['components.address_list.base.template']],
      ['wallets', ['components.wallets.base.template']],
      ['promotions', ['components.promotions.base.template']],
      ['orders_page', ['components.orders_page.base.template']],
      ['messages_page', ['components.messages_page.base.template']],
      ['saved_cards', ['components.saved_cards.base.template']],
      ['sessions', ['components.sessions.base.template']],
      ['favorites', ['components.favorites.base.template']],
      ['business_search', ['components.business_search.base.template']],
      ['search_field', ['components.search_bar.base.layout', 'components.search_bar.platforms.mobile_web.layout']],
      ['user_verification', ['components.user_verification.base.template']],
      ['reset_password', ['components.reset_password.base.template']],
      ['help', ['components.help.base.template', 'components.help.base.contact_phone', 'components.help.base.contact_email', 'components.help.base.contact_hours']],
      ['cms_page', ['components.cms_page.base.template']],
      ['home', ['components.home_hero.base.template']]
    ])
    section.groups.forEach((group) => expect(group.components).toBeUndefined())
  })

  // which screens each kind of site has (the dashboard evaluates the block; a group it does not name shows always)
  describe('applies_when', () => {
    const block = FULL_SCHEMA.site.$extensions['co.ordering.applies_when']
    const names = (key) => `screens.${key}`
    const shown = (site) => section.groups
      .filter((group) => Object.entries(block.groups[names(group.key)] || {}).every(([path, allowed]) => allowed.includes(site[path])))
      .map((group) => group.key)
    const site = (mode, experience, trackingOnly = false) => ({ 'site.mode': mode, 'site.experience': experience, 'site.tracking_only': trackingOnly })
    const everywhere = ['product_modal', 'account_invite', 'access', 'store_page', 'search_field', 'order_details', 'checkout', 'profile', 'address_list', 'wallets', 'promotions', 'orders_page', 'messages_page', 'saved_cards', 'sessions', 'favorites', 'user_verification', 'reset_password', 'help', 'cms_page', 'header']

    it('names only groups of Screen designs, and only values their site setting has', () => {
      expect(block.version).toBe(1)
      Object.entries(block.groups).forEach(([key, rules]) => {
        expect(section.groups.map((group) => names(group.key))).toContain(key)
        Object.entries(rules).forEach(([path, allowed]) => {
          const node = path.split('.').reduce((item, part) => item[part], FULL_SCHEMA)
          const known = node.$type === 'boolean' ? [true, false] : node.$extensions['co.ordering'].options
          expect(Array.isArray(allowed) && allowed.length > 0 && allowed.every((value) => known.includes(value))).toBe(true)
        })
      })
    })

    it('a marketplace has the store listing and its home, never the Full Website home page', () => {
      expect(shown(site('marketplace', 'ordering_only')).sort()).toEqual([...everywhere, 'business_listing', 'business_search', 'home'].sort())
      expect(shown(site('marketplace', 'full_website'))).not.toContain('landing')
    })

    it('a franchise has the listing, its home and, with a Full Website, the home page', () => {
      expect(shown(site('franchise', 'ordering_only')).sort()).toEqual([...everywhere, 'business_listing', 'business_search', 'home', 'store_selector'].sort())
      expect(shown(site('franchise', 'full_website')).sort()).toEqual([...everywhere, 'business_listing', 'business_search', 'home', 'landing', 'franchise_home', 'store_selector'].sort())
    })

    it('one store has no listing nor ordering home, and only a Full Website has the home page', () => {
      expect(shown(site('single_store', 'full_website')).sort()).toEqual([...everywhere, 'landing'].sort())
      expect(shown(site('single_store', 'ordering_only')).sort()).toEqual([...everywhere].sort())
    })

    it('a tracking-only site has the header and nothing else, whatever its type and experience', () => {
      ;['marketplace', 'single_store', 'franchise'].forEach((mode) => {
        expect(shown(site(mode, 'full_website', true))).toEqual(['header'])
      })
    })

    it('renames the home so it is not taken for the home page', () => {
      expect(section.groups.find((group) => group.key === 'home').label.default).toBe('Ordering home')
      expect(section.groups.find((group) => group.key === 'landing').label.default).toBe('Home page')
    })
  })
})
