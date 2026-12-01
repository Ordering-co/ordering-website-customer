import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { userFixture } from '../../__tests__/helpers/profileWalletTestMocks'
import { defaultTheme, renderWith } from '../../../styles/__tests__/themeTestUtils'
import { useConfig } from '~components/contexts/ConfigContext'
import { UserFormDetailsUI } from '../index'

vi.mock('react-hook-form', () => ({
  useForm: () => ({ register: () => null, handleSubmit: (fn) => fn, errors: {}, formState: { errors: {} }, setValue: vi.fn() })
}))
// typing a valid number: the button calls the field's callback as InputPhoneNumber does
vi.mock('~ui/src/components/InputPhoneNumber', () => ({
  InputPhoneNumber: ({ setValue, handleIsValid }) => (
    <button type='button' onClick={() => { handleIsValid(true); setValue('+12015550123', true) }}>Type a phone</button>
  )
}))
vi.mock('~ui/src/components/SignUpForm', () => ({ SignUpForm: () => null }))
vi.mock('~ui/src/components/LanguageSelectorList', () => ({ LanguageSelectorList: () => null }))
vi.mock('~ui/src/components/DatePicker', () => ({ DatePickerUI: () => null }))
vi.mock('~ui/src/hooks/useEnabledLanguages', () => ({
  useEnabledLanguages: () => ({ loading: false, languages: [], hasMultiple: false })
}))

// with the phone verification on, saving a new phone asks an account for the SMS code (the form
// tells UserDetails to open it); a guest saves the contact without one: the API takes it, and the guest is not verified
const validationFields = { loading: false, fields: { checkout: { cellphone: { code: 'cellphone', enabled: true, required: true } } } }
const typed = { loading: false, changes: { cellphone: '2015550123', country_phone_code: '1' }, result: { error: false } }

describe('UserFormDetails: the SMS code when the phone changes ', () => {
  let configs
  let previous

  beforeEach(() => {
    configs = useConfig()[0].configs
    previous = { ...configs }
    configs.verification_phone_required = { value: '1' }
  })

  afterEach(() => {
    Object.keys(configs).forEach((key) => delete configs[key])
    Object.assign(configs, previous)
  })

  const typePhone = (userData, { guestForm = false } = {}) => {
    const setWillVerifyOtpState = vi.fn()
    renderWith(defaultTheme, (
      <UserFormDetailsUI
        isEdit
        isCheckout
        isCheckoutSection
        isCheckoutGuestForm={guestForm}
        formState={typed}
        validationFields={validationFields}
        userData={userData}
        requiredFields={['cellphone']}
        setWillVerifyOtpState={setWillVerifyOtpState}
        handleChangeInput={vi.fn()}
        handleButtonUpdateClick={vi.fn()}
        handleChangeNotifications={vi.fn()}
        notificationList={{}}
        showField={() => true}
        isRequiredField={() => false}
        toggleIsEdit={vi.fn()}
        cleanFormState={vi.fn()}
      />
    ))
    fireEvent.click(screen.getByRole('button', { name: 'Type a phone' }))
    return setWillVerifyOtpState
  }

  it('an account that changes its phone is asked for the code', () => {
    const setWillVerifyOtpState = typePhone({ ...userFixture, cellphone: undefined, guest_id: undefined })
    expect(setWillVerifyOtpState).toHaveBeenCalledWith(true)
  })

  it('a guest that saves its phone is not: no verification opens, and the phone is still the field the form takes', () => {
    const setWillVerifyOtpState = typePhone({ ...userFixture, cellphone: undefined, guest_id: 'g1' }, { guestForm: true })
    expect(setWillVerifyOtpState).not.toHaveBeenCalled()
  })

  it('an account with the setting off is not asked either', () => {
    configs.verification_phone_required = { value: '0' }
    const setWillVerifyOtpState = typePhone({ ...userFixture, cellphone: undefined, guest_id: undefined })
    expect(setWillVerifyOtpState).not.toHaveBeenCalled()
  })
})
