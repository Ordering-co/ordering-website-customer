import React from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { whenLoaded } from '../../../../AddressList/__tests__/loadableNow'
import { renderWithProviders } from '../../../../../../../__tests__/helpers/testUtils'
import { StoreSearchField } from '../StoreSearchField'

// the search field of the store lists opens the full-screen search, suggests the stores already loaded
// (three at most) and counts them only when the list is complete.
vi.mock('@loadable/component', async () => ({ default: (await import('../../../../AddressList/__tests__/loadableNow')).loadableNow }))
beforeAll(() => whenLoaded())
beforeEach(() => window.localStorage.clear())

const STORES = ['Pizza One', 'Pizza Two', 'Pizza Three', 'Pizza Four', 'Sushi Bar'].map((name, index) => ({ id: index + 1, name }))

const draw = (props = {}) => {
  const onSearch = vi.fn()
  renderWithProviders(<StoreSearchField businesses={STORES} hasMore={false} search='' placeholder='Search' onSearch={onSearch} {...props} />)
  return { onSearch }
}
const open = async () => {
  fireEvent.click(screen.getByRole('textbox'))
  return screen.findByRole('searchbox')
}

describe('StoreSearchField', () => {
  it('opens the screen, suggests at most three stores whose name matches and counts all of them', async () => {
    const { onSearch } = draw()
    const box = await open()
    fireEvent.change(box, { target: { value: 'pizza' } })
    const stores = screen.getByRole('region', { name: 'Stores' })
    expect(within(stores).getAllByRole('button').filter((button) => button.dataset.docControl === 'search-screen-suggestion')).toHaveLength(3)
    expect(screen.getByRole('button', { name: /See results \(4\)/ })).toBeInTheDocument()
    fireEvent.submit(box.closest('form'))
    expect(onSearch).toHaveBeenCalledWith('pizza')
    await waitFor(() => expect(screen.queryByRole('searchbox')).toBeNull())
  })

  it('a suggestion applies the name of the store as the search', async () => {
    const { onSearch } = draw()
    fireEvent.change(await open(), { target: { value: 'sush' } })
    fireEvent.click(within(screen.getByRole('region', { name: 'Stores' })).getAllByRole('button').find((button) => button.textContent.includes('Sushi Bar')))
    expect(onSearch).toHaveBeenCalledWith('Sushi Bar')
  })

  it('with more pages the count is not promised, and a term no loaded store has can still be searched', async () => {
    const { onSearch } = draw({ hasMore: true })
    const box = await open()
    fireEvent.change(box, { target: { value: 'pizza' } })
    expect(screen.queryByRole('button', { name: /See results/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Search “pizza”' })).toBeInTheDocument()
    fireEvent.change(box, { target: { value: 'margherita' } })
    expect(screen.queryByText(/Nothing matches/)).toBeNull()
    fireEvent.submit(box.closest('form'))
    expect(onSearch).toHaveBeenCalledWith('margherita')
  })

  it('shows the applied search in the field and its X removes it', () => {
    const { onSearch } = draw({ search: 'pizza' })
    expect(screen.getByRole('textbox')).toHaveValue('pizza')
    fireEvent.click(screen.getByRole('button', { name: 'Remove search' }))
    expect(onSearch).toHaveBeenCalledWith('')
  })
})
