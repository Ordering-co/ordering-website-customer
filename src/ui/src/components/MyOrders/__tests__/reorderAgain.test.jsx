import React from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { ReorderAgain } from '../reorderAgain'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'

// "Order again", the row of dishes the customer ordered (My orders, and the favorites reuse it)

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
vi.mock('../ReorderProductModal', () => ({
  default: ({ product, onSave, onClose }) => (
    <div role='dialog' aria-label='Product window' data-product={product.product_id}>
      <button type='button' onClick={onSave}>Save</button>
      <button type='button' onClick={onClose}>Close</button>
    </div>
  )
}))

const pizza = { id: 1, name: 'Pizza Place', slug: 'pizza', available: true }
const dish = (id, name, extra = {}) => ({ id, product_id: id, category_id: 4, name, price: 9.5, images: `d${id}.png`, business: pizza, businessId: 1, ...extra })
const DISHES = Array.from({ length: 10 }, (_, index) => dish(index + 1, `Dish ${index + 1}`))

beforeAll(() => whenLoaded())
beforeEach(() => { HTMLElement.prototype.scrollBy = vi.fn() })

describe('ReorderAgain', () => {
  it('draws nothing without dishes', () => {
    const view = renderWithProviders(<ReorderAgain products={[]} />)
    expect(view.container).toBeEmptyDOMElement()
  })

  it('a titled row of up to eight dishes, each with its store and price, and See all only when asked for', () => {
    const onSeeAll = vi.fn()
    renderWithProviders(<ReorderAgain products={DISHES} onSeeAll={onSeeAll} />)
    expect(screen.getByRole('heading', { level: 2, name: 'Order again' })).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Order again' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(8)
    expect(within(list).getAllByText('Pizza Place')).toHaveLength(8)
    expect(within(list).getAllByText('$9.5')).toHaveLength(8)
    fireEvent.click(screen.getByText('See all'))
    expect(onSeeAll).toHaveBeenCalled()
  })

  it('without onSeeAll there is no See all', () => {
    renderWithProviders(<ReorderAgain products={DISHES} />)
    expect(screen.queryByText('See all')).toBeNull()
  })

  it('Add opens the product window of that dish; saving it goes to the store to finish the cart', async () => {
    const onBusinessClick = vi.fn()
    renderWithProviders(<ReorderAgain products={DISHES} onBusinessClick={onBusinessClick} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add: Dish 2' }))
    const window = await screen.findByRole('dialog', { name: 'Product window' })
    expect(window).toHaveAttribute('data-product', '2')
    fireEvent.click(within(window).getByText('Save'))
    expect(onBusinessClick).toHaveBeenCalledWith(pizza)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closing the product window changes nothing', async () => {
    const onBusinessClick = vi.fn()
    renderWithProviders(<ReorderAgain products={DISHES} onBusinessClick={onBusinessClick} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add: Dish 1' }))
    fireEvent.click(await screen.findByText('Close'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onBusinessClick).not.toHaveBeenCalled()
  })

  it('the grid shows all of them under its own title', () => {
    renderWithProviders(<ReorderAgain view='grid' products={DISHES} />)
    expect(screen.queryByRole('heading')).toBeNull()
    expect(within(screen.getByRole('list', { name: 'Order again' })).getAllByRole('listitem')).toHaveLength(10)
  })

  it('the arrows scroll the row, and in a right-to-left store the other way', () => {
    const { unmount } = renderWithProviders(<ReorderAgain products={DISHES} />)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(HTMLElement.prototype.scrollBy.mock.calls.at(-1)[0].left).toBeGreaterThanOrEqual(0)
    unmount()
    HTMLElement.prototype.scrollBy = vi.fn()
    // a row 100 wide: 80 a step
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 100 })
    renderWithProviders(<ReorderAgain products={DISHES} />, { theme: { ...themeWithValues(), rtl: true } })
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(HTMLElement.prototype.scrollBy.mock.calls.at(-1)[0].left).toBe(-80)
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(HTMLElement.prototype.scrollBy.mock.calls.at(-1)[0].left).toBe(80)
    delete HTMLElement.prototype.clientWidth
  })
})
