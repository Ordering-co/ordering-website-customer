import React from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { openSearchScreen } from '../../../../../__tests__/helpers/searchScreen'
import { ProfessionalBusinessFilter } from '../index'

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
beforeAll(() => whenLoaded())

vi.mock('~ui/src/design-system/components/Select', () => ({
  Select: ({ defaultValue, options }) => (
    <div data-testid='sort-select' data-value={defaultValue}>
      {options?.map((o) => o.content || o.name || o.value).join(',')}
    </div>
  )
}))

describe('ProfessionalBusinessFilter', () => {
  it('renders search and price filters', () => {
    const { getByTestId, getByPlaceholderText } = renderWithProviders(
      <ProfessionalBusinessFilter
        sortByValue='rank'
        sortByOptions={[{ value: 'rank', content: 'Rank' }]}
        handleChangeSortBy={vi.fn()}
        handleChangeSearch={vi.fn()}
        searchValue=''
        business={{}}
        handleChangePriceFilterValues={vi.fn()}
        priceFilterValues={{ min: '', max: '' }}
      />
    )
    expect(getByPlaceholderText('Search Products')).toBeInTheDocument()
    expect(getByPlaceholderText('Min')).toBeInTheDocument()
    expect(getByPlaceholderText('Max')).toBeInTheDocument()
    expect(getByTestId('sort-select')).toBeInTheDocument()
  })

  it('the search is its own screen: it suggests the menu\'s products and hands the term to handleChangeSearch when it is sent; the X takes it away', async () => {
    const handleChangeSearch = vi.fn()
    const business = { id: 5, categories: [{ id: 1, products: [{ id: 11, name: 'Haircut', price: 10 }, { id: 12, name: 'Hair dye', price: 30 }, { id: 13, name: 'Massage', price: 40 }] }] }
    const { getByPlaceholderText, findByRole, getByRole } = renderWithProviders(
      <ProfessionalBusinessFilter
        sortByOptions={[]}
        handleChangeSearch={handleChangeSearch}
        searchValue='hair'
        business={business}
        handleChangePriceFilterValues={vi.fn()}
        priceFilterValues={{}}
      />
    )
    fireEvent.click(getByRole('button', { name: 'Remove search' }))
    expect(handleChangeSearch).toHaveBeenLastCalledWith('')
    const input = await openSearchScreen(getByPlaceholderText('Search Products'))
    fireEvent.change(input, { target: { value: 'hair' } })
    expect(await findByRole('button', { name: /See results \(2\)/ })).toBeInTheDocument()
    fireEvent.submit(input.closest('form'))
    await waitFor(() => expect(handleChangeSearch).toHaveBeenLastCalledWith('hair'))
  })
})
