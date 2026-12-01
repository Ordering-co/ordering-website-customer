import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { StoreMenuSkeleton } from '../StoreMenuSkeleton'

// the store page's loading skeleton has the structure of the design that is selected: the parts the loaded menu
// has (the categories' column and the cart beside the direct menu from the desktop cut, the classic's bar with the search and
// the tabs, the showcase's chips) and the product piece of that design. The boxes are measured in a browser
// (e2e/design/store-skeleton.spec.js); here, which parts each design draws.

const viewport = vi.hoisted(() => ({ width: 390, height: 844 }))
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => viewport }))

const parts = () => ({
  root: document.querySelector('[data-doc-section=business-menu][data-skeleton]'),
  index: document.querySelector('[data-doc-section=business-menu-index-list]'),
  bar: document.querySelector('[data-doc-section=business-menu-bar]'),
  tabs: document.querySelector('[role=tablist]'),
  chips: document.querySelectorAll('[data-doc-section=business-menu-categories] button').length,
  cart: document.querySelector('[data-doc-section=business-cart-aside]'),
  search: document.querySelector('input[name=search]'),
  items: document.querySelectorAll('[data-skeleton-item]').length
})

beforeEach(() => { viewport.width = 390 })

describe('the menu skeleton follows the design', () => {
  it('menu on a phone: the bar with the search and the tabs, rows, no column and no cart', () => {
    renderWithProviders(<StoreMenuSkeleton variant='menu' cart />)
    const found = parts()
    expect(found.root).toHaveAttribute('data-doc-variant', 'menu')
    expect(found.bar).toBeInTheDocument()
    expect(found.search).toBeInTheDocument()
    expect(found.tabs).toBeInTheDocument()
    expect(found.index).toBeNull()
    expect(found.cart).toBeNull()
    expect(found.items).toBe(8)
  })

  it('menu on a desktop: the categories in a column beside the menu and, with the cart design, the cart panel', () => {
    viewport.width = 1440
    renderWithProviders(<StoreMenuSkeleton variant='menu' cart />)
    const found = parts()
    expect(found.index).toBeInTheDocument()
    expect(found.tabs).toBeNull()
    expect(found.cart).toBeInTheDocument()
  })

  it('menu on a desktop without the cart column (menu_index_no_cart): the column and no cart panel', () => {
    viewport.width = 1440
    renderWithProviders(<StoreMenuSkeleton variant='menu' cart={false} />)
    const found = parts()
    expect(found.index).toBeInTheDocument()
    expect(found.cart).toBeNull()
  })

  it('classic (cover): the bar with the search and the tabs at any width, cards, no column', () => {
    for (const width of [390, 1440]) {
      viewport.width = width
      const { unmount } = renderWithProviders(<StoreMenuSkeleton variant='cover' cart />)
      const found = parts()
      expect(found.root).toHaveAttribute('data-doc-variant', 'cover')
      expect(found.search).toBeInTheDocument()
      expect(found.tabs).toBeInTheDocument()
      expect(found.index).toBeNull()
      expect(found.cart).toBeNull()
      unmount()
    }
  })

  it('showcase: the chips with the search first, tiles, no tabs, column or cart', () => {
    for (const width of [390, 1440]) {
      viewport.width = width
      const { unmount } = renderWithProviders(<StoreMenuSkeleton variant='showcase' cart />)
      const found = parts()
      expect(found.root).toHaveAttribute('data-doc-variant', 'showcase')
      expect(found.chips).toBeGreaterThan(2)
      expect(found.tabs).toBeNull()
      expect(found.search).toBeNull()
      expect(found.index).toBeNull()
      expect(found.cart).toBeNull()
      unmount()
    }
  })

  it('is busy, hidden from assistive technology and has nothing to focus', () => {
    viewport.width = 1440
    renderWithProviders(<StoreMenuSkeleton variant='menu' cart />)
    const root = document.querySelector('[data-skeleton]')
    expect(root).toHaveAttribute('aria-busy', 'true')
    for (const control of root.querySelectorAll('button, input, a[href]')) {
      expect(control.closest('[aria-hidden=true]') || control.closest('.ghost-box'), control.outerHTML).not.toBeNull()
      expect(control.closest('.ghost-box') || control.getAttribute('tabindex') === '-1', control.outerHTML).toBeTruthy()
    }
  })
})
