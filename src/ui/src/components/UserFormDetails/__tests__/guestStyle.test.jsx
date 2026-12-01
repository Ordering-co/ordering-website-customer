import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { formStateFixture, userFixture } from '../../__tests__/helpers/profileWalletTestMocks'
import { defaultTheme, renderWith } from '../../../styles/__tests__/themeTestUtils'
import { UserFormDetailsUI } from '../index'

// the multi-checkout asks its guest as the checkout does (opt-in `isCheckoutGuestStyle`), with its own
// submit; every other form keeps its order and its labels

vi.mock('~ui/utils', async (importOriginal) => await importOriginal())
vi.mock('~ui/src/components/SignUpForm', () => ({ SignUpForm: () => null }))
vi.mock('~ui/src/components/LanguageSelectorList', () => ({ LanguageSelectorList: () => null }))
vi.mock('~ui/src/components/DatePicker', () => ({ DatePickerUI: () => null }))
vi.mock('~ui/src/hooks/useEnabledLanguages', () => ({
  useEnabledLanguages: () => ({ loading: false, languages: [], hasMultiple: false })
}))

const checkoutFields = ['name', 'lastname', 'email', 'mobile_phone'].map((code, index) => ({
  order_type_id: 1, enabled: true, required: false, validation_field: { id: index + 1, code, name: code, type: 'text' }
}))

const form = (props) => renderWith(defaultTheme, (
  <UserFormDetailsUI
    isEdit
    isCheckout
    isCheckoutSection
    isOrderTypeValidationField
    checkoutFields={checkoutFields}
    formState={{ ...formStateFixture, changes: {} }}
    validationFields={{ loading: false, fields: { checkout: {} } }}
    userData={{ ...userFixture, guest_id: 'g-1' }}
    requiredFields={['email']}
    handleChangeInput={vi.fn()}
    handleButtonUpdateClick={vi.fn()}
    handleChangeNotifications={vi.fn()}
    notificationList={{}}
    showField={() => true}
    isRequiredField={() => false}
    toggleIsEdit={vi.fn()}
    cleanFormState={vi.fn()}
    {...props}
  />
))

const order = (container) => Array.from(container.querySelectorAll('input[name], [data-testid="phone-input"]')).map((input) => input.getAttribute('name') ?? 'phone')

describe('UserFormDetails guest style (the multi-checkout)', () => {
  it('without it the form asks as it always did: the phone after the email', () => {
    const { container } = form({})
    expect(order(container)).toEqual(['name', 'lastname', 'email', 'phone'])
  })

  it('with it: name, last name, phone and last the email, labels above', () => {
    const { container } = form({ isCheckoutGuestStyle: true })
    expect(order(container)).toEqual(['name', 'lastname', 'phone', 'email'])
    expect(container.querySelector('label[for]')).not.toBeNull()
  })

  it('keeps its own submit (it is not the checkout\'s inline form): the Continue button shows and no form is marked as the checkout\'s', () => {
    const { container, getByRole } = form({ isCheckoutGuestStyle: true, isCheckoutPlace: true, isModal: true })
    expect(getByRole('button', { name: 'Continue' })).toBeVisible()
    expect(container.querySelector('[data-checkout-guest-form]')).toBeNull()
  })
})
