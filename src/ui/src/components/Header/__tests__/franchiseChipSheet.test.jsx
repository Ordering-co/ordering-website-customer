import React, { Suspense } from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { OrderContextChip } from '../OrderContextChip'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { resetFranchiseStoresCache } from '../../../../../pages/Landing/useFranchiseStores'
import { api, franchiseFetch, franchiseStores } from '../../../../../pages/Landing/__tests__/landingFixtures'

// The chip's sheet on a franchise's site : the store first (name, address, "Change store"), then the usual order context.
// The real Sheet, the real OrderContextUI and the real franchise stores hook (its fetch faked).
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: 390, height: 800 }) }))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [api] }))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{ options: { type: 1, address: { address: '123 Main St' }, moment: null } }, {}]
}))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: { preorder_status_enabled: { value: '1' }, order_types_allowed: { value: '1,2' } } }]
}))
vi.mock('~ui/src/components/AddressOrderType', () => ({ AddressOrderType: () => <div data-testid='address-order-type' /> }))
vi.mock('~ui/src/components/MomentContent', () => ({ MomentContent: () => null }))
vi.mock('~ui/src/components/AddressForm', () => ({ AddressForm: () => null }))
vi.mock('~ui/src/components/AddressList', () => ({ AddressList: () => null }))
// the setup's loadable never resolves a lazy chunk: React.lazy does
vi.mock('@loadable/component', async () => {
  const { lazy } = await import('react')
  return { default: (loader) => lazy(() => loader().then((component) => ({ default: component }))) }
})

const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'franchise', franchise_id: 7 }; return values })
const store = { id: 5, slug: 'casa-lupita', name: 'Tomball', type: 1 }

const openSheet = async ({ stores = franchiseStores } = {}) => {
  global.fetch = franchiseFetch({ stores })
  const openSelector = vi.fn()
  const view = renderWithProviders(
    <Suspense fallback={null}>
      <OrderContextChip label='Delivery · Tomball' onOpenModal={vi.fn()} franchise={{ store, openSelector }} />
    </Suspense>,
    { theme }
  )
  fireEvent.click(view.getByRole('button', { name: 'Your order: Delivery · Tomball' }))
  const sheet = await view.findByRole('dialog', { name: 'Your order' })
  return { ...view, sheet, openSelector }
}

describe('the chip\'s sheet on a franchise\'s site', () => {
  beforeAll(() => import('../OrderContextSheet'), 30000)
  beforeEach(() => resetFranchiseStoresCache())

  it('starts with the store, its address once the stores are read, and "Change store", then the usual controls', async () => {
    const { sheet } = await openSheet()
    const section = sheet.querySelector("[data-doc-section='header-order-context-store']")
    expect(section).toHaveTextContent('Tomball')
    await waitFor(() => expect(section).toHaveTextContent('14277 Kuykendahl Rd, Tomball, TX 77375'))
    expect(section.querySelector("[data-doc-control='header-change-store']")).toHaveTextContent('Change store')
    expect(sheet.querySelector("[data-doc-control='order-address-open']")).toHaveTextContent('123 Main St')
    expect(section.compareDocumentPosition(sheet.querySelector("[data-doc-control='order-address-open']")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('"Change store" closes the sheet and then takes the visitor to the selector', async () => {
    const { sheet, queryByRole, openSelector } = await openSheet()
    fireEvent.click(sheet.querySelector("[data-doc-control='header-change-store']"))
    await waitFor(() => expect(openSelector).toHaveBeenCalledTimes(1))
    expect(queryByRole('dialog', { name: 'Your order' })).toBeNull()
  })

  it('a franchise with one store only informs: no "Change store"', async () => {
    const { sheet } = await openSheet({ stores: [franchiseStores[1]] })
    const section = sheet.querySelector("[data-doc-section='header-order-context-store']")
    await waitFor(() => expect(section).toHaveTextContent('14277 Kuykendahl Rd'))
    expect(section.querySelector("[data-doc-control='header-change-store']")).toBeNull()
  })
})
