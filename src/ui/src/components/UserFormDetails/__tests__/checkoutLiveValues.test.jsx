import React from 'react'
import { fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { formStateFixture, userFixture, validationFieldsFixture } from '../../__tests__/helpers/profileWalletTestMocks'
import { defaultTheme, PlatformThemeProvider, renderWith } from '../../../styles/__tests__/themeTestUtils'
import { UserFormDetailsUI } from '../index'

// what the guest form tells the checkout (what is typed, and that a submit saved nothing)

vi.mock('react-hook-form', () => ({
  useForm: () => ({ register: () => null, handleSubmit: (fn) => fn, errors: {}, formState: { errors: {} }, setValue: vi.fn() })
}))
vi.mock('~ui/src/components/SignUpForm', () => ({ SignUpForm: () => null }))
vi.mock('~ui/src/components/LanguageSelectorList', () => ({ LanguageSelectorList: () => null }))
vi.mock('~ui/src/components/DatePicker', () => ({ DatePickerUI: () => null }))
vi.mock('~ui/src/hooks/useEnabledLanguages', () => ({
  useEnabledLanguages: () => ({ loading: false, languages: [], hasMultiple: false })
}))

const form = (props) => (
  <PlatformThemeProvider theme={defaultTheme}>
    <UserFormDetailsUI
      isEdit
      isCheckout
      isCheckoutSection
      isCheckoutGuestForm
      // new objects on every render, as UserDetails derives them
      formState={{ ...formStateFixture, changes: {} }}
      validationFields={validationFieldsFixture}
      userData={{ ...userFixture }}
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
  </PlatformThemeProvider>
)

describe('UserFormDetails onValuesChange', () => {
  it('does not tell again while the values are the same, however many renders bring new objects', () => {
    const onValuesChange = vi.fn()
    const { rerender } = renderWith(defaultTheme, form({ onValuesChange }).props.children)
    // the form settles on the user's saved phone right after it mounts: those are its first values
    const settled = onValuesChange.mock.calls.length
    expect(settled).toBeGreaterThan(0)
    expect(settled).toBeLessThanOrEqual(2)
    for (let render = 0; render < 5; render++) rerender(form({ onValuesChange }))
    expect(onValuesChange).toHaveBeenCalledTimes(settled)
    expect(onValuesChange).toHaveBeenLastCalledWith({ name: userFixture.name ?? '', lastname: userFixture.lastname ?? '', phone: expect.any(String) })
  })

  it('tells again when a value changes (what is typed wins over what was saved)', () => {
    const onValuesChange = vi.fn()
    const { rerender } = renderWith(defaultTheme, form({ onValuesChange }).props.children)
    const settled = onValuesChange.mock.calls.length
    rerender(form({ onValuesChange, formState: { ...formStateFixture, changes: { name: 'Anabel' } } }))
    expect(onValuesChange).toHaveBeenCalledTimes(settled + 1)
    expect(onValuesChange).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'Anabel' }))
  })

  it('is optional: a form nobody listens to renders', () => {
    expect(() => renderWith(defaultTheme, form({}).props.children)).not.toThrow()
  })
})

describe('UserFormDetails onSaved', () => {
  it('a submit with nothing to save tells the checkout none happened, so a request waiting for a save is let go', () => {
    const onSaved = vi.fn()
    const { container } = renderWith(defaultTheme, form({ onSaved, requiredFields: [] }).props.children)
    fireEvent.submit(container.querySelector('form'))
    expect(onSaved).toHaveBeenCalledWith(false)
  })

  it('a submit with changes does not tell it failed (the save does)', () => {
    const onSaved = vi.fn()
    const handleButtonUpdateClick = vi.fn()
    const { container } = renderWith(defaultTheme, form({ onSaved, handleButtonUpdateClick, formState: { ...formStateFixture, changes: { name: 'Anabel' } }, requiredFields: [] }).props.children)
    fireEvent.submit(container.querySelector('form'))
    expect(handleButtonUpdateClick).toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
  })
})
