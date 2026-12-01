import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { readChosenStore } from '../../../../../utils/franchiseStore'

// a store's page of a franchise's site is remembered as the chosen store (the header's chip reads it),
// even when the visitor came in by the URL; any other site keeps nothing.

vi.mock('~components/hooks/useFreeDeliveryProgress', () => ({ useFreeDeliveryProgress: () => ({ status: 'none' }) }))
vi.mock('~ui/src/components/ProductForm', () => ({ ProductForm: () => null }))
vi.mock('~ui/src/components/Cart', () => ({ Cart: () => null }))
vi.mock('~ui/src/components/Overlay/overlays', () => ({ DialogOverlay: () => null }))
vi.mock('~ui/src/components/RenderProductsLayout', () => ({ RenderProductsLayout: () => <div data-testid='render-products-layout' /> }))

const franchiseTheme = () => themeWithValues((values) => { values.site = { ...values.site, mode: 'franchise', franchise_id: 7 }; return values })
const store = { id: 4, name: 'Warren – Hoover Rd', slug: 'warren-hoover-rd', open: true }

const renderListing = async ({ theme, type = 2, business = store }) => {
  vi.resetModules()
  vi.doMock('~components/contexts/ConfigContext', () => ({ useConfig: () => [{ configs: { order_types_allowed: { value: '1|2' } } }] }))
  vi.doMock('~components/contexts/OrderContext', () => ({
    useOrder: () => [{ carts: {}, options: { type }, pickupWithoutAddress: false, loading: false }, { changeType: vi.fn(), setPickupWithoutAddress: vi.fn(), setAlert: vi.fn() }]
  }))
  vi.doMock('~components/contexts/SessionContext', () => ({ useSession: () => [{ auth: false, user: {} }, { login: vi.fn() }] }))
  vi.doMock('~components/contexts/EventContext', () => ({ useEvent: () => [{ emit: vi.fn(), on: vi.fn(), off: vi.fn() }] }))
  vi.doMock('~components/components/BusinessAndProductList', () => ({
    BusinessAndProductList: ({ UIComponent, ...rest }) => (
      <UIComponent
        businessState={{ business, loading: false, error: null }}
        categoryState={{ products: [], loading: false }}
        categorySelected={{ id: 1, name: 'Menu' }}
        productModal={{ open: false }}
        updateProductModal={vi.fn()}
        onProductRedirect={vi.fn()}
        handleChangeSearch={vi.fn()}
        errors={[]}
        notFound={false}
        {...rest}
      />
    )
  }))
  const { BusinessProductsListing } = await import('../index')
  const { readChosenStore: read } = await import('../../../../../utils/franchiseStore')
  renderWithProviders(<BusinessProductsListing />, { theme })
  return read
}

describe('BusinessProductsListing remembers the store of a franchise\'s site', () => {
  beforeEach(() => { window.localStorage.clear(); window.scrollTo = vi.fn() })
  afterEach(() => window.localStorage.clear())

  it('saves the store and the order type when its page loads', async () => {
    const read = await renderListing({ theme: franchiseTheme() })
    expect(read(7)).toEqual({ id: 4, slug: 'warren-hoover-rd', name: 'Warren – Hoover Rd', type: 2 })
  })

  it('tells the header (franchise-store-change) only when something changed', async () => {
    const changed = vi.fn()
    window.addEventListener('franchise-store-change', changed)
    await renderListing({ theme: franchiseTheme() })
    expect(changed).toHaveBeenCalledTimes(1)
    window.removeEventListener('franchise-store-change', changed)
  })

  it('a store that takes no orders online (reached by its URL) is not remembered', async () => {
    const read = await renderListing({ theme: franchiseTheme(), business: { ...store, online_ordering: false } })
    expect(read(7)).toBeNull()
  })

  it('a site that is not a franchise remembers nothing', async () => {
    await renderListing({ theme: themeWithValues() })
    expect(readChosenStore(7)).toBeNull()
    expect(window.localStorage.length).toBe(0)
  })
})
