import React, { useLayoutEffect } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { LOAD_DEADLINE_MS } from '../../../hooks/useLoadDeadline'

// the store page never stays in its loading skeleton. The business
// request can be cancelled (the SDK's XHR never settles after `abort()`), fail or
// be slow: each one ends in the menu, or in an error with Retry. The real
// OrderProvider and the real BusinessAndProductList controller run; only the
// network (the ordering SDK) and the leaf UI are mocked.

vi.mock('~components/hooks/useFreeDeliveryProgress', () => ({
  useFreeDeliveryProgress: () => ({ status: 'none' })
}))
vi.mock('~ui/src/components/ProductForm', () => ({ ProductForm: () => null }))
vi.mock('~ui/src/components/Cart', () => ({ Cart: () => null }))
vi.mock('~ui/src/components/Overlay/overlays', () => ({
  DialogOverlay: ({ open, children }) => (open ? <div data-testid='modal'>{children}</div> : null)
}))
// the layout shows the skeleton while `isLoading`: the test reads that flag, and records what each commit shows
const commits = vi.hoisted(() => [])
vi.mock('~ui/src/components/RenderProductsLayout', () => ({
  RenderProductsLayout: ({ isLoading, business }) => {
    useLayoutEffect(() => {
      commits.push({ menu: !isLoading && Boolean(business?.id), error: Boolean(document.getElementById('not-found-source')) })
    })
    return <div data-testid='render-products-layout' data-loading={String(!!isLoading)} data-store={String(business?.id ?? '')} />
  }
}))
vi.mock('@sentry/react', () => ({ captureMessage: vi.fn() }))

vi.unmock('~components/contexts/OrderContext')

const mocks = vi.hoisted(() => ({ businessGet: vi.fn() }))

const business = (overrides = {}) => ({ id: 1, slug: 'example_restaurant', name: 'Sixty', categories: [], ...overrides })
const NEVER = () => new Promise(() => {})
let orderActions

const renderListing = async ({ businessImpl, pathname = '/store/example_restaurant', theme = themeWithValues(), configs } = {}) => {
  window.history.pushState({}, '', pathname)
  vi.resetModules()
  mocks.businessGet.mockReset().mockImplementation(businessImpl || (() => Promise.resolve({ content: { error: false, result: business() } })))

  const configTuple = [{ configs: configs || { order_types_allowed: { value: '1|2|3' }, default_order_type: { value: 'delivery' } }, loading: false }]
  vi.doMock('~components/contexts/ConfigContext', () => ({ useConfig: () => configTuple }))
  const toastTuple = [[], { showToast: vi.fn() }]
  vi.doMock('~components/contexts/ToastContext', () => ({
    ToastType: { Error: 'error', Success: 'success', Info: 'info' },
    useToast: () => toastTuple,
    useToastActions: () => ({ showToast: vi.fn() })
  }))
  const ordering = {
    project: 'demo',
    businesses: (slug) => ({
      categories: () => ({ products: () => ({ parameters: () => ({ get: vi.fn() }) }) }),
      select: () => ({ parameters: (parameters) => ({ get: () => mocks.businessGet(slug, parameters) }) })
    }),
    setAccessToken: () => ({
      orderOptions: () => ({
        get: vi.fn().mockResolvedValue({ content: { error: false, result: { carts: [] } } }),
        save: vi.fn().mockResolvedValue({ content: { error: false, result: {} }, status: 200 })
      })
    })
  }
  const apiTuple = [ordering, { setOrdering: vi.fn(), setLanguage: vi.fn() }]
  vi.doMock('~components/contexts/ApiContext', () => ({ useApi: () => apiTuple }))

  commits.length = 0
  const { OrderProvider, useOrder } = await import('~components/contexts/OrderContext')
  const OrderProbe = () => { orderActions = useOrder()[1]; return null }
  const { BusinessProductsListing } = await import('../index')
  const strategy = {
    getItem: vi.fn().mockResolvedValue(null),
    setItem: vi.fn().mockResolvedValue(undefined),
    removeItem: vi.fn()
  }
  const listing = (slug) => (
    <OrderProvider strategy={strategy}>
      <OrderProbe />
      <BusinessProductsListing slug={slug} ordering={ordering} businessProps={['id', 'slug', 'categories']} notLoadProducts avoidBusinessLoading />
    </OrderProvider>
  )
  const rendered = renderWithProviders(listing('example_restaurant'), { theme, initialEntries: [pathname] })
  // a route change inside the app (/store/a to /store/b): the page stays mounted with another slug
  return { ...rendered, goTo: (slug) => rendered.rerender(listing(slug)) }
}

// in steps: React defers the effects an async act() schedules until it ends, so one long act would run them all at its end
const advance = async (ms) => {
  for (let elapsed = 0; elapsed < ms; elapsed += 500) await act(async () => { await vi.advanceTimersByTimeAsync(500) })
}
const layout = () => screen.getByTestId('render-products-layout')
const skeletonShown = () => layout().getAttribute('data-loading') === 'true'
const retryButton = () => screen.queryByRole('button', { name: 'Retry' })

describe('the store page always leaves its loading state ', () => {
  afterEach(() => { vi.useRealTimers() })

  it('a business request that never settles (the SDK never settles a cancelled XHR): after the deadline, an error with Retry replaces the skeleton', async () => {
    vi.useFakeTimers()
    await renderListing({ businessImpl: NEVER })
    await advance(1000)
    expect(mocks.businessGet).toHaveBeenCalledTimes(1)
    expect(skeletonShown()).toBe(true)

    await advance(LOAD_DEADLINE_MS)
    expect(skeletonShown()).toBe(false)
    expect(retryButton()).toBeInTheDocument()
  })

  it('Retry asks for the store again and the menu replaces the error', async () => {
    vi.useFakeTimers()
    await renderListing({ businessImpl: NEVER })
    await advance(LOAD_DEADLINE_MS + 1000)
    mocks.businessGet.mockImplementation(() => Promise.resolve({ content: { error: false, result: business() } }))

    await act(async () => { fireEvent.click(retryButton()) })
    await advance(100)
    expect(mocks.businessGet).toHaveBeenCalledTimes(2)
    expect(retryButton()).not.toBeInTheDocument()
    expect(skeletonShown()).toBe(false)
  })

  it('a failed business request (the SDK rejects a 5xx): an error with Retry, not the empty-menu message', async () => {
    vi.useFakeTimers()
    await renderListing({ businessImpl: () => Promise.reject(new Error('Internal error')) })
    await advance(1000)
    expect(skeletonShown()).toBe(false)
    expect(retryButton()).toBeInTheDocument()
    expect(screen.queryByText('This business has no products to show right now')).not.toBeInTheDocument()
  })

  it('Retry after a failed request clears the old error: the store loads again, then shows the menu', async () => {
    vi.useFakeTimers()
    await renderListing({ businessImpl: () => Promise.reject(new Error('Internal error')) })
    await advance(1000)
    expect(retryButton()).toBeInTheDocument()

    mocks.businessGet.mockImplementation(NEVER)
    await act(async () => { fireEvent.click(retryButton()) })
    await advance(500)
    expect(retryButton()).not.toBeInTheDocument()
    expect(skeletonShown()).toBe(true)

    mocks.businessGet.mockImplementation(() => Promise.resolve({ content: { error: false, result: business() } }))
    await advance(LOAD_DEADLINE_MS + 1000)
    // the second request never settles: the deadline again offers Retry
    expect(retryButton()).toBeInTheDocument()
    await act(async () => { fireEvent.click(retryButton()) })
    await advance(500)
    expect(retryButton()).not.toBeInTheDocument()
    expect(skeletonShown()).toBe(false)
  })

  it('a late answer never shows next to the error: no commit has the menu and the error together', async () => {
    vi.useFakeTimers()
    await renderListing({
      businessImpl: () => new Promise((resolve) => setTimeout(() => resolve({ content: { error: false, result: business() } }), LOAD_DEADLINE_MS + 3000))
    })
    await advance(LOAD_DEADLINE_MS + 1000)
    expect(retryButton()).toBeInTheDocument()
    await advance(5000)
    expect(layout().getAttribute('data-store')).toBe('1')
    expect(commits.some((commit) => commit.menu)).toBe(true)
    expect(commits.filter((commit) => commit.menu && commit.error)).toEqual([])
  })

  it('a reload that lasts keeps the menu it has: no error over it, no skeleton after the deadline', async () => {
    vi.useFakeTimers()
    await renderListing()
    await advance(1000)
    expect(layout().getAttribute('data-store')).toBe('1')
    expect(skeletonShown()).toBe(false)

    // a new order moment reloads the menu with a request that never settles
    mocks.businessGet.mockImplementation(NEVER)
    await act(async () => { await orderActions.changeMoment(new Date('2026-11-20T14:30:00Z')) })
    await advance(1000)
    expect(mocks.businessGet).toHaveBeenCalledTimes(2)
    expect(skeletonShown()).toBe(true)

    await advance(LOAD_DEADLINE_MS + 1000)
    expect(retryButton()).not.toBeInTheDocument()
    expect(skeletonShown()).toBe(false)
    expect(layout().getAttribute('data-store')).toBe('1')
  })

  it('a slow business request that answers before the deadline: the menu, no error', async () => {
    vi.useFakeTimers()
    await renderListing({
      businessImpl: () => new Promise((resolve) => setTimeout(() => resolve({ content: { error: false, result: business() } }), LOAD_DEADLINE_MS - 5000))
    })
    await advance(1000)
    expect(skeletonShown()).toBe(true)
    await advance(LOAD_DEADLINE_MS)
    expect(skeletonShown()).toBe(false)
    expect(retryButton()).not.toBeInTheDocument()
  })

  it('a slow answer that arrives after the error replaces it with the menu', async () => {
    vi.useFakeTimers()
    await renderListing({
      businessImpl: () => new Promise((resolve) => setTimeout(() => resolve({ content: { error: false, result: business() } }), LOAD_DEADLINE_MS + 3000))
    })
    await advance(LOAD_DEADLINE_MS + 1000)
    expect(retryButton()).toBeInTheDocument()
    await advance(5000)
    expect(retryButton()).not.toBeInTheDocument()
    expect(skeletonShown()).toBe(false)
  })

  describe('another store in the route (/store/a to /store/b, no reload)', () => {
    const storeB = () => business({ id: 2, slug: 'bravo' })
    const bySlug = (slow) => (slug) => (slug === 'bravo' ? slow() : Promise.resolve({ content: { error: false, result: business() } }))

    it('B is late: the skeleton, then the error with Retry; the menu of A is never under the URL of B', async () => {
      vi.useFakeTimers()
      const view = await renderListing({ businessImpl: bySlug(NEVER) })
      await advance(1000)
      expect(layout().getAttribute('data-store')).toBe('1')

      await act(async () => { view.goTo('bravo') })
      await advance(1000)
      expect(mocks.businessGet).toHaveBeenLastCalledWith('bravo', expect.anything())
      expect(skeletonShown()).toBe(true)
      expect(layout().getAttribute('data-store')).toBe('')

      await advance(LOAD_DEADLINE_MS)
      expect(skeletonShown()).toBe(false)
      expect(layout().getAttribute('data-store')).toBe('')
      expect(retryButton()).toBeInTheDocument()
      expect(commits.filter((commit) => commit.menu && commit.error)).toEqual([])
    })

    it('B fails: the error with Retry, not the menu of A; Retry brings B', async () => {
      vi.useFakeTimers()
      const view = await renderListing({ businessImpl: bySlug(() => Promise.reject(new Error('Internal error'))) })
      await advance(1000)
      await act(async () => { view.goTo('bravo') })
      await advance(1000)
      expect(layout().getAttribute('data-store')).toBe('')
      expect(retryButton()).toBeInTheDocument()

      mocks.businessGet.mockImplementation(() => Promise.resolve({ content: { error: false, result: storeB() } }))
      await act(async () => { fireEvent.click(retryButton()) })
      await advance(500)
      expect(layout().getAttribute('data-store')).toBe('2')
      expect(retryButton()).not.toBeInTheDocument()
    })

    it('B answers: its menu replaces the skeleton', async () => {
      vi.useFakeTimers()
      const view = await renderListing({ businessImpl: bySlug(() => new Promise((resolve) => setTimeout(() => resolve({ content: { error: false, result: storeB() } }), 3000))) })
      await advance(1000)
      await act(async () => { view.goTo('bravo') })
      await advance(1000)
      expect(layout().getAttribute('data-store')).toBe('')
      await advance(3000)
      expect(layout().getAttribute('data-store')).toBe('2')
      expect(skeletonShown()).toBe(false)
    })
  })

  describe('a 4xx the SDK resolves ({ error: true, result: [message] })', () => {
    it('is an error with Retry, not a blank page', async () => {
      vi.useFakeTimers()
      await renderListing({ businessImpl: () => Promise.resolve({ content: { error: true, result: ['Business unavailable'] } }) })
      await advance(1000)
      expect(skeletonShown()).toBe(false)
      expect(retryButton()).toBeInTheDocument()
      expect(screen.getByText('Business unavailable')).toBeInTheDocument()
      expect(screen.queryByText('This business has no products to show right now')).not.toBeInTheDocument()
    })

    it('Retry asks again and the menu replaces the error', async () => {
      vi.useFakeTimers()
      await renderListing({ businessImpl: () => Promise.resolve({ content: { error: true, result: ['Business unavailable'] } }) })
      await advance(1000)
      mocks.businessGet.mockImplementation(() => Promise.resolve({ content: { error: false, result: business() } }))
      await act(async () => { fireEvent.click(retryButton()) })
      await advance(500)
      expect(layout().getAttribute('data-store')).toBe('1')
      expect(retryButton()).not.toBeInTheDocument()
    })
  })
})
