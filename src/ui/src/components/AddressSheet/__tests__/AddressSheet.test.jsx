import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import AddressSheet from '../index'

// The sheet runs on the REAL controllers of ordering-components (AddressForm, AddressList): only the contexts and the
// network under them are replaced, so what is proved is what the sheet asks of them and what they do with it.
const env = vi.hoisted(() => ({
  auth: false,
  login: vi.fn(),
  changeAddress: vi.fn(),
  saved: [],
  type: 1,
  saveResult: null,
  calls: []
}))

vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: { use_alternative_to_google_maps: { value: '1' }, map_box_token: { value: 'token' }, google_maps_api_key: { value: '' } } }]
}))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ auth: env.auth, user: { id: 7 }, token: 'user-token' }, { login: env.login, refreshUserInfo: vi.fn() }]
}))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{ options: { type: env.type, address: {} }, loading: false, carts: {} }, { changeAddress: env.changeAddress }]
}))
vi.mock('~components/contexts/ApiContext', () => ({
  useApi: () => [{
    users: (id) => ({
      save: async (data) => { env.calls.push(['guest', data]); return { content: { result: { id: 99, session: { access_token: 'guest-token' } } } } },
      addresses: (addressId) => ({
        get: async () => {
          env.calls.push(['list', id])
          return { content: { error: false, result: env.saved } }
        },
        save: async (data) => { env.calls.push(['save', id, addressId, data]); return env.saveResult(data, addressId) }
      })
    }),
    setAccessToken () { return this }
  }]
}))

const SUGGESTION = { mapbox_id: 'm1', full_address: '1 Main St, Springfield', name: '1 Main St', context: { address: { address_number: '1' } } }
const RETRIEVED = {
  features: [{
    geometry: { coordinates: [-74, 40.7] },
    properties: { full_address: '1 Main St, Springfield', mapbox_id: 'm1', context: { country: { name: 'USA', country_code: 'US' }, place: { name: 'Springfield' }, address: { address_number: '1' } } }
  }]
}

const openSheet = (props = {}) => {
  const onSelected = vi.fn()
  const onClose = vi.fn()
  const view = renderWithProviders(<AddressSheet open onClose={onClose} onSelected={onSelected} {...props} />)
  return { ...view, onSelected, onClose }
}

describe('AddressSheet (real AddressForm and AddressList controllers)', () => {
  beforeEach(() => {
    env.auth = false
    env.type = 1
    env.saved = []
    env.calls = []
    env.changeAddress.mockReset()
    env.login.mockReset()
    env.saveResult = (data) => ({ content: { error: false, result: { id: 5, ...data } } })
    global.fetch = vi.fn(async (url) => ({
      json: async () => (String(url).includes('/suggest') ? { suggestions: [SUGGESTION] } : RETRIEVED)
    }))
  })

  it('a guest is titled with the question, never "Guest", and finds an address by typing', async () => {
    const view = openSheet()
    const dialog = await view.findByRole('dialog', { name: 'Where do you get your order?' })
    expect(view.queryByRole('dialog', { name: 'Guest' })).toBeNull()
    const field = within(dialog).getByRole('textbox', { name: 'Type your address' })
    fireEvent.change(field, { target: { value: '1 Main' } })
    expect(await within(dialog).findByRole('button', { name: /1 Main St, Springfield/ })).toBeInTheDocument()
    expect(String(global.fetch.mock.calls[0][0])).toContain('api.mapbox.com/search/searchbox/v1/suggest')
  })

  it('choosing a suggestion creates the guest, stores the address and selects it as the order\'s (as the old modal did), then reports it', async () => {
    const view = openSheet()
    const dialog = await view.findByRole('dialog')
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Type your address' }), { target: { value: '1 Main' } })
    fireEvent.click(await within(dialog).findByRole('button', { name: /1 Main St, Springfield/ }))
    await waitFor(() => expect(view.onSelected).toHaveBeenCalledTimes(1))
    // the guest first, then the address with the place Mapbox gave
    expect(env.calls[0][0]).toBe('guest')
    const [, userId, , data] = env.calls.find(([kind]) => kind === 'save')
    expect(userId).toBe(99)
    expect(data).toMatchObject({ address: '1 Main St, Springfield', location: { lat: 40.7, lng: -74 }, country_code: 'US' })
    expect(env.login).toHaveBeenCalled()
    await waitFor(() => expect(env.changeAddress).toHaveBeenCalled())
    expect(env.changeAddress.mock.calls[0][0]).toMatchObject({ id: 5, address: '1 Main St, Springfield' })
    expect(view.onSelected.mock.calls[0][0]).toMatchObject({ id: 5 })
  })

  it('a signed-in customer sees the saved addresses and picks one: it becomes the default and the order\'s address', async () => {
    env.auth = true
    env.saved = [{ id: 11, address: '5 Oak Ave', address_notes: 'Door B', country_code: 'US' }, { id: 12, address: '9 Pine Rd', country_code: 'US' }]
    env.saveResult = (data, addressId) => ({ content: { error: false, result: { id: addressId, default: true, country_code: 'US' } } })
    const view = openSheet()
    const dialog = await view.findByRole('dialog')
    const row = await within(dialog).findByRole('button', { name: /5 Oak Ave/ })
    expect(within(dialog).getByText('Your saved addresses')).toBeInTheDocument()
    expect(within(dialog).getByText('Door B')).toBeInTheDocument()
    fireEvent.click(row)
    await waitFor(() => expect(view.onSelected).toHaveBeenCalledTimes(1))
    expect(view.onSelected.mock.calls[0][0]).toMatchObject({ id: 11 })
    expect(env.calls.find(([kind]) => kind === 'save').slice(1)).toEqual([7, 11, { default: true }])
    expect(env.changeAddress).toHaveBeenCalledWith(11, expect.objectContaining({ country_code: 'US' }))
  })

  it('in customer mode the saved addresses are the customer\'s the staff member orders for (user-customer), not their own', async () => {
    env.auth = true
    env.saved = [{ id: 31, address: '7 Elm St', country_code: 'US' }]
    window.localStorage.setItem('user-customer', JSON.stringify({ id: 42 }))
    try {
      const view = openSheet()
      await within(await view.findByRole('dialog')).findByRole('button', { name: /7 Elm St/ })
      expect(env.calls.find(([kind]) => kind === 'list')).toEqual(['list', 42])
    } finally {
      window.localStorage.removeItem('user-customer')
    }
  })

  it('a guest does not see saved addresses', async () => {
    const view = openSheet()
    const dialog = await view.findByRole('dialog')
    expect(within(dialog).queryByText('Your saved addresses')).toBeNull()
  })

  it('for a pickup order the title asks where from', async () => {
    env.type = 2
    const view = openSheet()
    expect(await view.findByRole('dialog', { name: 'Where are you picking up from?' })).toBeInTheDocument()
  })

  it('an address the API refuses stays on the sheet, says so and offers the complete form; nothing is reported', async () => {
    env.saveResult = () => ({ content: { error: true, result: ['Something is wrong'] } })
    const view = openSheet()
    const dialog = await view.findByRole('dialog')
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Type your address' }), { target: { value: '1 Main' } })
    fireEvent.click(await within(dialog).findByRole('button', { name: /1 Main St, Springfield/ }))
    const problem = await within(dialog).findByRole('alert')
    expect(problem).toHaveTextContent('Please try again')
    expect(within(problem).getByRole('button', { name: 'Enter the full address' })).toBeInTheDocument()
    expect(view.onSelected).not.toHaveBeenCalled()
  })

  it('its close button reports onClose', async () => {
    const view = openSheet()
    const dialog = await view.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(view.onClose).toHaveBeenCalled())
  })
})
