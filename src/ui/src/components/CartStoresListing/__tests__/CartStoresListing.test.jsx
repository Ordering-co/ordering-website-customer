import React, { useState } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { openSearchScreen, searchOnScreen } from '../../../../../__tests__/helpers/searchScreen'
import { CartStoresListing } from '../index'

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
beforeAll(() => whenLoaded())

const businessFixture = vi.hoisted(() => ({
  id: 1,
  name: 'Demo Store',
  slug: 'demo-store',
  logo: 'logo.png',
  enabled: true
}))

vi.mock('~ui/src/components/BusinessController', () => ({
  BusinessController: ({ business }) => <div data-testid='store-card'>{business?.name}</div>
}))
vi.mock('~ui/src/components/NotFoundSource', () => ({
  NotFoundSource: () => <div data-testid='not-found' />
}))

vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [
    {
      options: { type: 1 },
      carts: { 'businessId:1': { uuid: 'cart-1', business_id: 1 } }
    },
    { refreshOrderOptions: vi.fn() }
  ]
}))

vi.mock('~components/components/CartStoresListing', () => ({
  // narrows the stores by the search as the controller does
  CartStoresListing: ({ UIComponent, ...rest }) => {
    const [searchValue, setSearchValue] = useState('')
    const stores = [businessFixture, { ...businessFixture, id: 2, name: 'Other Place' }]
    return (
      <UIComponent
        storesState={{ loading: false, result: stores.filter((store) => store.name.toLowerCase().includes(searchValue.toLowerCase())), error: null }}
        searchValue={searchValue}
        businessIdSelect={null}
        changeStoreState={{ loading: false, result: { business_id: 1 } }}
        handleChangeSearch={setSearchValue}
        handleCartStoreChange={vi.fn()}
        cartuuid='cart-1'
        {...rest}
      />
    )
  }
}))

describe('CartStoresListing', () => {
  it('renders store list and the search field', () => {
    const { getByPlaceholderText, getByText } = renderWithProviders(<CartStoresListing />)
    expect(getByPlaceholderText('Search Businesses')).toBeInTheDocument()
    expect(getByText('Demo Store')).toBeInTheDocument()
  })

  it('the stores narrow when the search is sent from its screen, which suggests and counts them; the X brings them back', async () => {
    const { getByPlaceholderText, getAllByTestId, getByRole, findByRole } = renderWithProviders(<CartStoresListing />)
    const input = await openSearchScreen(getByPlaceholderText('Search Businesses'))
    fireEvent.change(input, { target: { value: 'other' } })
    expect(getByRole('button', { name: /See results \(1\)/ })).toBeInTheDocument()
    expect(getAllByTestId('store-card', { hidden: true })).toHaveLength(2)
    fireEvent.submit(input.closest('form'))
    await waitFor(() => expect(getAllByTestId('store-card')).toHaveLength(1))
    // with a search applied the screen still suggests from every store
    await searchOnScreen(getByPlaceholderText('Search Businesses'), 'demo')
    expect(getAllByTestId('store-card')[0]).toHaveTextContent('Demo Store')
    fireEvent.click(await findByRole('button', { name: 'Remove search' }))
    await waitFor(() => expect(getAllByTestId('store-card')).toHaveLength(2))
  })
})
