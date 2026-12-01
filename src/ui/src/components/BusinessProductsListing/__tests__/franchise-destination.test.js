import { describe, expect, it, vi } from 'vitest'
import { readSharedDestinationProduct } from '../franchise-destination'

const setup = (strategy, result) => {
  const get = vi.fn().mockResolvedValue({ content: { result } })
  const parameters = vi.fn(() => ({ get }))
  const products = vi.fn(() => ({ parameters }))
  const categories = vi.fn(() => ({ products }))
  const businesses = vi.fn(() => ({ categories }))
  const getFranchise = vi.fn().mockResolvedValue({ content: { result: { product_matching: strategy } } })
  const request = { ordering: { get: getFranchise, businesses }, franchiseId: 8, store: { id: 9 }, product: { id: 1, category_id: 2 }, type: 2 }
  return { getFranchise, parameters, products, categories, businesses, request }
}

describe('finding a product in the destination catalog', () => {
  it('only accepts the shared product after reading it in the selected store’s active menu', async () => {
    const found = { id: 1, category_id: 2, price: 7 }
    const { getFranchise, request, businesses, categories, products, parameters } = setup('shared_menu', found)
    await expect(readSharedDestinationProduct(request)).resolves.toBe(found)
    expect(getFranchise).toHaveBeenCalledExactlyOnceWith('franchises/8', { query: { params: 'id,product_matching' }, json: true })
    expect(businesses).toHaveBeenCalledExactlyOnceWith(9)
    expect(categories).toHaveBeenCalledExactlyOnceWith(2)
    expect(products).toHaveBeenCalledExactlyOnceWith(1)
    expect(parameters).toHaveBeenCalledExactlyOnceWith({ type: 2, moment: null, version: 'v2' })
  })

  it.each(['franchise_key', 'sku', 'external_id', undefined])('does not infer shared IDs under %s', async (strategy) => {
    const { request, businesses } = setup(strategy, { id: 1, category_id: 2 })
    await expect(readSharedDestinationProduct(request)).resolves.toBeNull()
    expect(businesses).not.toHaveBeenCalled()
  })

  it('rejects a result in the wrong category', async () => {
    const { request } = setup('shared_menu', { id: 1, category_id: 33 })
    await expect(readSharedDestinationProduct(request)).resolves.toBeNull()
  })
})
