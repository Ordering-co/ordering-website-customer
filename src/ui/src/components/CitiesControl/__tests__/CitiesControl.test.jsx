import React from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor } from '@testing-library/react'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { searchOnScreen } from '../../../../../__tests__/helpers/searchScreen'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { CitiesControl } from '../index'

vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
beforeAll(() => whenLoaded())

describe('CitiesControl', () => {
  it('renders title and enabled cities', () => {
    const { getByText } = renderWithProviders(
      <CitiesControl
        cities={[{ id: 1, name: 'Austin', enabled: true }]}
        onClose={vi.fn()}
        handleChangeCity={vi.fn()}
      />
    )
    expect(getByText('Select a store')).toBeInTheDocument()
    expect(getByText('Austin')).toBeInTheDocument()
  })

  it('calls onClose when continue is clicked', () => {
    const onClose = vi.fn()
    const { getByText } = renderWithProviders(
      <CitiesControl
        cities={[{ id: 1, name: 'Austin', enabled: true }]}
        onClose={onClose}
        handleChangeCity={vi.fn()}
      />
    )
    fireEvent.click(getByText('Continue'))
    expect(onClose).toHaveBeenCalled()
  })

  it('the search is its own screen: the cities narrow when it is sent, and the X brings them back', async () => {
    const { getByText, queryByText, getByPlaceholderText, getByRole } = renderWithProviders(
      <CitiesControl
        cities={[{ id: 1, name: 'Austin', enabled: true }, { id: 2, name: 'Zürich', enabled: true }]}
        onClose={vi.fn()}
        handleChangeCity={vi.fn()}
      />
    )
    await searchOnScreen(getByPlaceholderText('Search Cities'), 'zuri')
    expect(getByText('Zürich')).toBeInTheDocument()
    expect(queryByText('Austin')).toBeNull()
    fireEvent.click(getByRole('button', { name: 'Remove search' }))
    await waitFor(() => expect(getByText('Austin')).toBeInTheDocument())
  })
})
