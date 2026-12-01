import React from 'react'
import { useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, business, franchiseStores } from '../../__tests__/landingFixtures'
import { page } from '../../../CustomPage/__tests__/pageFixtures'
import { useFranchiseStores, useMainStore } from '../../useFranchiseStores'
import { useStoreLanding } from '../../useStoreLanding'
import { useFranchiseLocations } from '~ui/src/components/StoreSelector/useFranchiseLocations'
import { renderCustomPage } from '../render'

// What the sections of a page read while the server renders it (the caches renderCustomPage seeds) and where the page believes it is.
// The page's view is replaced by a probe that reads them the way the live sections do: the real view's sections come with their own tests.
vi.unmock('~components/contexts/LanguageContext')
vi.unmock('~components/contexts/ConfigContext')
vi.unmock('~components/contexts/SessionContext')
vi.unmock('~components/contexts/ApiContext')
vi.unmock('~components/contexts/OrderContext')
vi.unmock('~components/contexts/UtilsContext')
vi.unmock('~components/contexts/SiteContext')
vi.unmock('~components/contexts/EventContext')
vi.unmock('~ui/hooks/useWindowSize')
vi.unmock('swiper/react')
vi.unmock('~ui/utils')
vi.unmock('react-loading-skeleton')
vi.unmock('~ui-icon')

vi.mock('../../../CustomPage/View', () => ({
  CustomPageView: () => {
    const { pathname } = useLocation()
    const stores = useFranchiseStores()
    const main = useMainStore()
    const landing = useStoreLanding(main.store, ['menu'])
    const locations = useFranchiseLocations()
    const seen = {
      pathname,
      stores: stores.data?.map((store) => store.id) ?? null,
      main: main.store,
      business: landing.business.data?.name ?? null,
      menu: landing.menu.data?.map((category) => category.name) ?? null,
      menuLoading: landing.menu.loading,
      locations: locations.data?.map((store) => store.city?.name ?? store.name) ?? null
    }
    return <script type='application/json' id='seen'>{JSON.stringify(seen)}</script>
  }
}))

const envelope = { version: 2, complete: false, product_type: 'marketplace_website', schema_version: '26.0', preset: null, site_theme_id: 41, updated_at: '2026-10-09 10:00:00', values: { site: { experience: 'full_website', name: 'Luna', mode: 'franchise', franchise_id: 7, main_store: 5 } } }
const menu = [{ id: 1, name: 'Tacos', count: 1, dishes: [{ id: 3, name: 'Birria', price: 14.99 }] }]
const locations = { stores: [{ id: 2, name: 'Downtown', city: { id: 1, name: 'Houston' } }, { id: 5, name: 'Tomball' }] }
const seenIn = (html) => JSON.parse(/id="seen">([^<]*)</.exec(html)[1].replace(/&quot;/g, '"'))
const render = (extra) => seenIn(renderCustomPage({ envelope, page, api, ...extra }).html)

describe('renderCustomPage: what the sections find in the caches', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    global.fetch = vi.fn()
  })

  it('with the page\'s data: the stores, the main store with its menu and the franchise\'s locations, with no read', () => {
    const seen = render({ landing: { business, menu, franchiseStores }, store: 'casa-lupita', locations })
    expect(seen).toMatchObject({ stores: [2, 5, 9], main: 5, business: 'Casa Lupita', menu: ['Tacos'], menuLoading: false, locations: ['Houston', 'Tomball'] })
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('without it: they are loading, as the client\'s first render finds them', () => {
    const seen = render({})
    expect(seen).toMatchObject({ stores: null, main: null, business: null, menu: null, locations: null })
  })

  it('the locations alone do not seed the landing\'s stores, and the landing alone does not seed the locations', () => {
    expect(render({ locations })).toMatchObject({ stores: null, locations: ['Houston', 'Tomball'] })
    expect(render({ landing: { business, franchiseStores }, store: 'casa-lupita' })).toMatchObject({ stores: [2, 5, 9], locations: null })
  })

  it('knows the route it is on: /page/<slug> by default, the page\'s own route when it takes one over', () => {
    expect(render({})).toMatchObject({ pathname: `/page/${page.slug}` })
    expect(render({ path: '/contact' })).toMatchObject({ pathname: '/contact' })
  })

  it('leaves nothing behind: the next render starts from nothing', () => {
    render({ landing: { business, menu, franchiseStores }, store: 'casa-lupita', locations })
    expect(render({})).toMatchObject({ stores: null, business: null, locations: null })
  })
})
