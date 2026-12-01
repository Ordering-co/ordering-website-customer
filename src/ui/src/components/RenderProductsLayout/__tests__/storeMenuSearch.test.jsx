import React from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { StoreMenu } from '../StoreMenu'
import { menuProducts, productSearchProps } from '../productSearch'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'

// implementation notes (option B): the store's product search is typed on its own screen; the menu below is narrowed only when
// the customer searches. The bar no longer sticks over the keyboard (implementation notes had a field in it; implementation notes).

// the search screen is lazy: load it at once (the global mock renders nothing lazy); the menu's other lazy pieces stay out
vi.mock('@loadable/component', async () => {
  const { loadableNow } = await import('../../AddressList/__tests__/loadableNow')
  return { default: (loader) => /Search(Screen|Dropdown)/.test(String(loader)) ? loadableNow(loader) : () => null }
})
beforeAll(() => whenLoaded())
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: 390, height: 844 }) }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [{ options: { type: 2, moment: null } }, {}] }))
vi.mock('~ui/src/components/NotFoundSource', () => ({ NotFoundSource: ({ content }) => <div>{content}</div> }))

const products = [
  { id: 11, name: 'Cheeseburger', price: 9, category_id: 1, images: 'a.jpg' },
  { id: 12, name: 'Chicken burger', price: 10, category_id: 1 },
  { id: 21, name: 'Lemonade', price: 3, category_id: 2, description: 'with fresh lemon' }
]
const categories = [{ id: 1, name: 'Burgers', products: products.slice(0, 2) }, { id: 2, name: 'Drinks', products: products.slice(2) }]
const base = {
  categories,
  business: { id: 7, categories },
  currentCart: {},
  categoryState: { products, loading: false },
  searchValue: '',
  onClickCategory: vi.fn(),
  onProductClick: vi.fn(),
  onProductAdd: vi.fn()
}

const openScreen = async () => {
  fireEvent.click(screen.getByRole('textbox', { name: 'Search Products' }))
  return screen.findByRole('searchbox')
}

describe('the store product search screen', () => {
  beforeEach(() => window.localStorage.clear())

  // the products are searched inside the screen: every match, with each letter, from the menu in memory
  it.each(['menu', 'cover'])('%s: the field opens the screen; the matching products are in it, with each letter, and nothing is applied to the menu', async (variant) => {
    const handleChangeSearch = vi.fn()
    renderWithProviders(<StoreMenu {...base} variant={variant} handleChangeSearch={handleChangeSearch} />)
    const field = await openScreen()
    fireEvent.change(field, { target: { value: 'burger' } })
    expect(screen.getByRole('status')).toHaveTextContent('2 products for “burger”')
    expect(screen.getAllByRole('button', { name: /: Add to cart/ })).toHaveLength(2)
    expect(screen.queryByRole('button', { name: /See results/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Search “/ })).toBeNull()
    // Enter keeps the term (the recents) and the screen stays: the menu is not touched
    fireEvent.submit(field.closest('form'))
    expect(handleChangeSearch).not.toHaveBeenCalled()
    expect(screen.getByRole('searchbox')).toBeInTheDocument()
    expect(JSON.parse(window.localStorage.getItem('ordering_recent_searches:products:7'))).toEqual(['burger'])
  })

  it('a product matches by name or description, and one letter already filters', async () => {
    renderWithProviders(<StoreMenu {...base} variant='menu' handleChangeSearch={vi.fn()} />)
    const field = await openScreen()
    fireEvent.change(field, { target: { value: 'fresh' } })
    expect(screen.getByRole('status')).toHaveTextContent('1 product for “fresh”')
    fireEvent.change(field, { target: { value: 'c' } })
    expect(screen.getByRole('status')).toHaveTextContent(/products for “c”/)
    fireEvent.change(field, { target: { value: 'zzz' } })
    expect(screen.getByText(/Nothing matches “zzz”/)).toBeInTheDocument()
  })

  it('the simple list is a card for each product; the grouped screen groups them by category with title and count', async () => {
    const themed = (layout) => themeWithValues((values) => {
      values.components.search_bar.base.layout = layout
      return values
    })
    const { unmount } = renderWithProviders(<StoreMenu {...base} variant='menu' handleChangeSearch={vi.fn()} />, { theme: themed('list') })
    fireEvent.change(await openScreen(), { target: { value: 'e' } })
    expect(screen.queryByRole('heading', { name: /Burgers/ })).toBeNull()
    expect(document.querySelectorAll('[data-doc-control=search-screen-product]')).toHaveLength(3)
    unmount()
    renderWithProviders(<StoreMenu {...base} variant='menu' handleChangeSearch={vi.fn()} />, { theme: themed('grouped') })
    fireEvent.change(await openScreen(), { target: { value: 'e' } })
    expect(screen.getByRole('heading', { name: 'Burgers · 2' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Drinks · 1' })).toBeInTheDocument()
  })

  it('a product, or its «+», goes to the store\'s own window and the screen stays; the cart bar says what was added', async () => {
    const onProductClick = vi.fn()
    const onProductAdd = vi.fn()
    const onViewCart = vi.fn()
    const currentCart = { total: 18, products: [{ id: 21, quantity: 2 }] }
    renderWithProviders(<StoreMenu {...base} variant='menu' handleChangeSearch={vi.fn()} onProductClick={onProductClick} onProductAdd={onProductAdd} onViewCart={onViewCart} currentCart={currentCart} />)
    fireEvent.change(await openScreen(), { target: { value: 'lemon' } })
    fireEvent.click(document.querySelector('[data-doc-control=search-screen-product-open]'))
    expect(onProductClick).toHaveBeenCalledWith(products[2])
    fireEvent.click(screen.getByRole('button', { name: 'Lemonade: Add to cart (2)' }))
    expect(onProductAdd).toHaveBeenCalledWith(products[2])
    expect(screen.getByRole('searchbox')).toBeInTheDocument()
    // the cart the store already has: its units and total, and its own «View cart»
    const bar = screen.getByRole('button', { name: /View cart · 2/ })
    expect(bar).toHaveTextContent('$18')
    fireEvent.click(bar)
    expect(onViewCart).toHaveBeenCalled()
  })

  it('showcase: the search chip opens the screen; the applied search is a chip that takes it away', async () => {
    const handleChangeSearch = vi.fn()
    renderWithProviders(<StoreMenu {...base} variant='showcase' searchValue='lemon' handleChangeSearch={handleChangeSearch} />)
    fireEvent.click(screen.getByRole('button', { name: /Remove search: lemon/ }))
    expect(handleChangeSearch).toHaveBeenCalledWith('')
    fireEvent.click(screen.getByRole('button', { name: 'Search Products' }))
    expect((await screen.findByRole('searchbox')).value).toBe('lemon')
  })

  it.each([['list', 'Back'], ['grouped', 'Cancel']])('showcase: the chip\'s screen follows the theme (%s: «%s»)', async (layout, button) => {
    const theme = themeWithValues((values) => {
      values.components.search_bar.base.layout = layout
      return values
    })
    renderWithProviders(<StoreMenu {...base} variant='showcase' handleChangeSearch={vi.fn()} />, { theme })
    fireEvent.click(screen.getByRole('button', { name: 'Search Products' }))
    await screen.findByRole('searchbox')
    expect(screen.getByRole('button', { name: button })).toBeInTheDocument()
  })

  it('showcase with the dropdown layout: the search is a field in the chips bar and its menu suggests the products', async () => {
    const handleChangeSearch = vi.fn()
    const theme = themeWithValues((values) => {
      values.components.search_bar.base.layout = 'dropdown'
      return values
    })
    renderWithProviders(<StoreMenu {...base} variant='showcase' handleChangeSearch={handleChangeSearch} />, { theme })
    expect(screen.queryByRole('button', { name: 'Search Products' })).toBeNull()
    const field = await screen.findByRole('combobox', { name: 'Search Products' })
    fireEvent.focus(field)
    fireEvent.change(field, { target: { value: 'burger' } })
    expect(await screen.findAllByRole('option')).toHaveLength(2)
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(handleChangeSearch).toHaveBeenCalledWith('burger')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('a dish the menu repeats is found once: by its id, and by its name and price under another id (the featured copies)', () => {
    const wings = (id) => ({ id, name: 'Crispy Chicken Wings', price: 4.95, category_id: id })
    const business = { categories: [{ id: 1, name: 'Featured items', products: [wings(12)] }, { id: 2, name: 'Side dishes', products: [wings(18), wings(18), { id: 30, name: 'Gyoza', price: 4.95 }] }] }
    expect(menuProducts(business).map((p) => p.id)).toEqual([18, 30])
    const { results } = productSearchProps({ business, t: (key, text) => text, onProductClick: () => {} })
    const found = results.find('wings')
    expect(found.count).toBe(1)
    // it is the dish's own category that groups it, not the featured one
    expect(found.groups.map((group) => [group.title, group.items.length])).toEqual([['Side dishes', 1]])
  })

  it('a menu of hundreds of products is filtered in memory, every match with no limit', () => {
    const many = Array.from({ length: 800 }, (_, i) => ({ id: i + 1, name: `Dish ${i + 1} ${i % 2 ? 'spicy' : 'mild'}`, price: i + 1 }))
    const business = { categories: [{ id: 1, name: 'A', products: many.slice(0, 400) }, { id: 2, name: 'B', products: many.slice(400) }] }
    const { results } = productSearchProps({ business, t: (key, text) => text, onProductClick: () => {} })
    const started = performance.now()
    const found = results.find('spicy')
    expect(found.count).toBe(400)
    expect(found.groups.map((group) => group.items.length)).toEqual([200, 200])
    expect(performance.now() - started, 'filtering 800 products takes a few ms').toBeLessThan(250)
    expect(results.find('dish').count).toBe(800)
  })

  it('hundreds of matches are all in the screen', async () => {
    const many = Array.from({ length: 600 }, (_, i) => ({ id: i + 1, name: `Dish ${i + 1}`, price: 5, category_id: 1 }))
    const business = { id: 7, categories: [{ id: 1, name: 'Big', products: many }] }
    renderWithProviders(<StoreMenu {...base} business={business} categories={business.categories} categoryState={{ products: many, loading: false }} variant='menu' handleChangeSearch={vi.fn()} />)
    fireEvent.change(await openScreen(), { target: { value: 'dish' } })
    const cards = document.querySelectorAll('[data-doc-control=search-screen-product]')
    expect(cards).toHaveLength(600)
  })

  it('the dropdown filters the menu while typing (once the typing pauses, no request), shows at most six rows, and a row opens the product', async () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, name: `Burger ${i + 1}`, price: 5, category_id: 1 }))
    const business = { id: 7, categories: [{ id: 1, name: 'Burgers', products: many }] }
    const handleChangeSearch = vi.fn()
    const onProductClick = vi.fn()
    const theme = themeWithValues((values) => {
      values.components.search_bar.base.layout = 'dropdown'
      return values
    })
    renderWithProviders(<StoreMenu {...base} business={business} categories={business.categories} categoryState={{ products: many, loading: false }} variant='menu' handleChangeSearch={handleChangeSearch} onProductClick={onProductClick} />, { theme })
    const field = await screen.findByRole('combobox', { name: 'Search Products' })
    fireEvent.focus(field)
    ;['b', 'bu', 'bur', 'burg'].forEach((value) => fireEvent.change(field, { target: { value } }))
    expect(handleChangeSearch, 'nothing is applied while the keys are still coming').not.toHaveBeenCalled()
    await waitFor(() => expect(handleChangeSearch).toHaveBeenCalledTimes(1))
    expect(handleChangeSearch).toHaveBeenCalledWith('burg')
    expect(screen.getAllByRole('option')).toHaveLength(6)
    fireEvent.click(screen.getAllByRole('option')[0])
    expect(onProductClick).toHaveBeenCalledWith(many[0])
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('menuProducts takes the whole menu (subcategories too), once each', () => {
    const business = { categories: [{ products: [products[0]], subcategories: [{ products: [products[0], products[1]] }] }] }
    expect(menuProducts(business).map((p) => p.id)).toEqual([11, 12])
    expect(menuProducts({}, products).length).toBe(3)
  })
})
