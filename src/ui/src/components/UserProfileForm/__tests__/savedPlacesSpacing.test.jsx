import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { formStateFixture, userFixture } from '../../__tests__/helpers/profileWalletTestMocks'
import { cssFor, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { UserProfileForm } from '../index'

// /profile?view=savedPlaces: its list of addresses (the address list's controller stubbed with a default and two saved
// addresses) and the page's containers around it
const ADDRESSES = [
  { id: 1, address: '123 Main St', tag: 'home', location: { lat: 1, lng: 1 } },
  { id: 3, address: '7 Oak Ave', tag: 'favorite', location: { lat: 3, lng: 3 } },
  { id: 2, address: '9 Elm Rd', tag: 'office', default: true, location: { lat: 2, lng: 2 } }
]

// the address list's designs load on demand (loadable), which setupTests draws as nothing: here they draw once loaded
vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
vi.mock('~components/components/UserFormDetails', () => ({
  UserFormDetails: ({ UIComponent, ...rest }) => (
    <UIComponent
      isEdit={false}
      formState={formStateFixture}
      userData={{ ...userFixture, addresses: ADDRESSES }}
      user={userFixture}
      toggleIsEdit={vi.fn()}
      handleButtonUpdateClick={vi.fn()}
      handlechangeImage={vi.fn()}
      handleSendOtp={vi.fn()}
      verifyPhoneState={{ result: null }}
      setFormState={vi.fn()}
      cleanFormState={vi.fn()}
      isHiddenAddress={false}
      {...rest}
    />
  )
}))
vi.mock('~ui/src/components/UserFormDetails', () => ({
  UserFormDetailsUI: () => <div data-testid='user-form-details-stub' />
}))
vi.mock('~ui/src/components/StudentsList', () => ({
  StudentsList: () => null
}))
vi.mock('~ui/hooks/useCountdownTimer', () => ({
  useCountdownTimer: () => [60, vi.fn(), vi.fn()]
}))
vi.mock('~ui/src/components/AddressForm', () => ({
  AddressForm: () => <div data-testid='address-form' />
}))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [
    { options: { type: 1, address: {} }, loading: false, carts: {} },
    { refreshOrderOptions: vi.fn() }
  ]
}))
vi.mock('~components/components/AddressList', () => ({
  AddressList: ({ UIComponent, ...rest }) => (
    <UIComponent
      {...rest}
      actionStatus={{ loading: false, error: null }}
      addressList={{ loading: false, addresses: ADDRESSES }}
      handleDelete={vi.fn()}
      setAddressList={vi.fn()}
      handleSetDefault={vi.fn()}
    />
  )
}))

// the address list is a lazy part of the profile: it is drawn once its chunk has loaded (the first time, the transform of
// everything it imports is part of the wait)
const LAZY_WAIT = 15000
vi.setConfig({ testTimeout: 30000 })

const renderSavedPlaces = async (theme) => {
  const view = renderWithProviders(<UserProfileForm view='savedPlaces' />, { theme })
  await view.findAllByRole('heading', { level: 1 }, { timeout: LAZY_WAIT })
  await view.findAllByRole('radio', {}, { timeout: LAZY_WAIT })
  return view
}

describe('saved places page', () => {
  it('the addresses (the default one first) are rows of one list, each with Edit and Delete in words', async () => {
    const view = await renderSavedPlaces(themeWithValues())
    const items = Array.from(document.querySelectorAll('[data-doc-control="address-item"]'))
    expect(items).toHaveLength(3)
    expect(items[0]).toHaveAttribute('data-doc-default', 'true')
    const group = items[0].closest('[role="radiogroup"]')
    expect(group).not.toBeNull()
    items.forEach((li) => expect(li.closest('[role="radiogroup"]')).toBe(group))
    expect(view.getAllByRole('button', { name: /^Edit:/ })).toHaveLength(3)
    expect(view.getAllByRole('button', { name: /^Delete:/ })).toHaveLength(3)
  })

  // the address list's buttons are base pieces : a `button { width / align-self }` rule of the page's
  // containers (unlayered, so it beats the piece's utilities) squeezed them
  it('no rule of the page\'s containers reaches the buttons of the address list', async () => {
    const view = await renderSavedPlaces(themeWithValues())
    const edit = view.getAllByRole('button', { name: /^Edit:/ })[0]
    const containers = []
    for (let el = edit.parentElement; el && el !== document.body; el = el.parentElement) containers.push(el)
    expect(containers.length).toBeGreaterThan(3)
    containers.forEach((el) => expect(cssFor(el)).not.toMatch(/\s+button\s*[{,]/))
  })
})
