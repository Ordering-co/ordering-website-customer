import { createElement } from 'react'
import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BrandMenuContext, useMenuPrice } from '~ui/src/components/BusinessProductsListing/brandMenu'
import { franchiseMenuMode } from '../franchiseMenu'

const main = { id: 1, slug: 'main' }
const branch = { id: 2, slug: 'branch' }
const stores = [main, branch]

describe('franchiseMenuMode', () => {
  it('uses the configured main store for browsing and never infers it from list order', () => {
    expect(franchiseMenuMode({ stores, mainStoreId: '1' })).toEqual({ mode: 'brand', store: main })
    expect(franchiseMenuMode({ stores, mainStoreId: 404 })).toEqual({ mode: 'store_first', missingMain: true })
    expect(franchiseMenuMode({ stores })).toEqual({ mode: 'store_first', missingMain: true })
  })

  it('opens the actual online location if there is exactly one', () => {
    expect(franchiseMenuMode({ stores: [branch] })).toEqual({ mode: 'store', store: branch })
    expect(franchiseMenuMode({ stores: [{ ...branch, online_ordering: false }] }).mode).toBe('store_first')
  })

  it('honors only a remembered online location from this franchise', () => {
    expect(franchiseMenuMode({ stores, mainStoreId: 1, chosen: { id: '2', slug: 'old-slug' } })).toEqual({ mode: 'store', store: branch })
    expect(franchiseMenuMode({ stores, mainStoreId: 1, chosen: { id: 404 } })).toEqual({ mode: 'brand', store: main })
    expect(franchiseMenuMode({ stores: [main, { ...branch, online_ordering: false }], mainStoreId: 1, chosen: branch })).toEqual({ mode: 'brand', store: main })
  })

  it('distinguishes unavailable locations from missing main store configuration', () => {
    expect(franchiseMenuMode({ loading: true })).toEqual({ mode: 'loading' })
    expect(franchiseMenuMode({ error: new Error('network') })).toEqual({ mode: 'error' })
    expect(franchiseMenuMode({ stores: [] })).toEqual({ mode: 'store_first', missingMain: true })
  })
})

it('labels a catalog price as provisional only on the brand menu', () => {
  const format = value => `$${value.toFixed(2)}`
  const translate = (_key, fallback) => fallback
  const branchPrice = renderHook(() => useMenuPrice(format, translate)).result.current
  const brandPrice = renderHook(() => useMenuPrice(format, translate), {
    wrapper: ({ children }) => createElement(BrandMenuContext.Provider, { value: { name: 'Brand' } }, children)
  }).result.current
  expect(branchPrice(19.5)).toBe('$19.50')
  expect(brandPrice(19.5)).toBe('From $19.50')
})
