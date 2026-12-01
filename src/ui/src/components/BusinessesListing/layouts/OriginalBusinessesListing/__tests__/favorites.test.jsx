import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../../../styles/__tests__/themeTestUtils'
import { ListLayout } from '../ListLayout'
import { GridLayout } from '../GridLayout'
import { ShowcaseLayout } from '../ShowcaseLayout'

// the favorite heart of a store writes through the submodule's BusinessController, which tells the list
// (`handleUpdateBusinessList`) and the page's ids (`favoriteIds`, `setFavoriteIds`) what changed. The three designs must hand
// those three props to every store they draw, as the call center's card gets them.
const seen = vi.hoisted(() => [])
vi.mock('~components/components/BusinessController', () => ({
  BusinessController: (props) => {
    seen.push(props)
    return null
  }
}))
vi.mock('~ui/hooks/useWindowSize', () => ({
  useWindowSize: () => ({ width: 390, height: 800 })
}))

const store = (id, extra = {}) => ({ id, name: `Store ${id}`, slug: `store-${id}`, open: true, featured: false, ...extra })
const theme = (layout) => themeWithValues((values) => {
  values.components.business_listing_page.base.layout = layout
  return values
})
const props = () => ({
  businesses: [store(1, { featured: true }), store(2), store(3, { open: false }), store(4, { featured: true, open: false })],
  total: null,
  isLoading: false,
  isLoadingMore: false,
  hasMore: false,
  hasError: false,
  problem: null,
  onLoadMore: vi.fn(),
  headingLevel: 'h2',
  nameLevel: 'h3',
  orderType: 1,
  moment: null,
  // (the closed stores in their place: the list folds them in a strip)
  closedLast: false,
  isCustomerMode: false,
  showControls: true,
  extraFilters: [],
  searchValue: '',
  dishSearch: { status: 'idle', term: '', matches: {}, found: [], total: 0 },
  onBusinessClick: vi.fn(),
  onPreorder: vi.fn(),
  businessUrlTemplate: '/store/:business_slug',
  handleUpdateBusinessList: vi.fn(),
  favoriteIds: [2],
  setFavoriteIds: vi.fn()
})

describe.each([
  ['list', ListLayout],
  ['grid', GridLayout],
  ['showcase', ShowcaseLayout]
])('%s: the favorite reaches the list', (layout, Layout) => {
  it('every store gets handleUpdateBusinessList, favoriteIds and setFavoriteIds', () => {
    seen.length = 0
    const given = props()
    // (the showcase asks for the dishes of its cards)
    global.fetch = vi.fn(() => Promise.resolve({ ok: true, json: async () => ({ error: false, result: [] }) }))
    renderWithProviders(<Layout {...given} />, { theme: theme(layout) })
    const drawn = new Set(seen.map((entry) => entry.business.id))
    expect([...drawn].sort()).toEqual([1, 2, 3, 4])
    seen.forEach((entry) => {
      expect(entry.handleUpdateBusinessList).toBe(given.handleUpdateBusinessList)
      expect(entry.favoriteIds).toBe(given.favoriteIds)
      expect(entry.setFavoriteIds).toBe(given.setFavoriteIds)
    })
  })
})
