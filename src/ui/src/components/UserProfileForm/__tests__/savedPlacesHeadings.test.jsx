import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { formStateFixture, userFixture } from '../../__tests__/helpers/profileWalletTestMocks'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { UserProfileForm } from '../index'

// /profile?view=savedPlaces: the profile with the real address list (its controller stubbed with a default and a saved
// address), in the design the theme chose for it (the list, by default)
const ADDRESSES = [
  { id: 1, address: '123 Main St', tag: 'home', location: { lat: 1, lng: 1 } },
  { id: 2, address: '9 Elm Rd', tag: 'office', default: true, location: { lat: 2, lng: 2 } }
]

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
  return view
}

describe('saved places page headings', () => {
  it('the title is the one h1, with the theme\'s h1 typography, and the page has no other heading', async () => {
    const theme = themeWithValues()
    const view = await renderSavedPlaces(theme)
    const h1 = view.getAllByRole('heading', { level: 1 })
    expect(h1).toHaveLength(1)
    expect(h1[0]).toHaveTextContent('Addresses')
    expect(h1[0]).toHaveStyle({ fontSize: `${theme.values.tokens.typography.h1.size}px` })
    expect(view.queryAllByRole('heading', { level: 2 })).toHaveLength(0)
    expect(view.queryByText('Explore nearby')).toBeNull()
  })
})
