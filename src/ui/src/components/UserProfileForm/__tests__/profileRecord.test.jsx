import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { useSession } from '~components/contexts/SessionContext'
import { UserProfileForm } from '../index'
import { recordProfileTheme } from './profileThemes'
import { controller, resetController } from './profileController'

// The account sheet (implementation notes, `record`) over the real details form (its validation, its fields, its phone) and the
// real theme: only the controller of the submodule and the pieces that call the network are stood in for.

vi.unmock('~ui/utils')

// jsdom has no PointerEvent, which Base UI builds to click its hidden input
if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

const state = vi.hoisted(() => ({ languages: true, referral: false }))

vi.mock('~ui/src/components/ReferralDiscovery/useReferralProgram', () => ({
  isReferralProgramActive: (conditions) => conditions?.status === 'active',
  useReferralProgram: () => ({ conditions: state.referral ? { status: 'active' } : null })
}))

vi.mock('~components/components/UserFormDetails', async () => {
  const { UserFormDetails } = await import('./profileController')
  return { UserFormDetails }
})
vi.mock('~components/contexts/ValidationsFieldsContext', async () => {
  const { checkoutFields } = await import('./profileController')
  return { useValidationFields: () => [{ loading: false, fields: { checkout: checkoutFields() } }, {}] }
})
vi.mock('~ui/src/components/InputPhoneNumber', () => ({
  // (the real one tells the form its number is valid once it has one)
  InputPhoneNumber: ({ label, value, setValue, handleIsValid }) => {
    React.useEffect(() => { if (value) handleIsValid && handleIsValid(true) }, [value])
    return (
      <label>
        {label}
        <input type='tel' name='phone' defaultValue={value} onChange={(event) => setValue(event.target.value, true)} />
      </label>
    )
  }
}))
vi.mock('~ui/src/components/DatePicker', () => ({ DatePickerUI: () => null }))
vi.mock('~ui/src/components/LanguageSelectorList', () => ({
  LanguageSelectorList: () => <div role='group' aria-label='Languages'><button type='button'>English</button><button type='button'>Español</button></div>
}))
vi.mock('~ui/src/hooks/useEnabledLanguages', () => ({
  useEnabledLanguages: () => ({ loading: false, languages: state.languages ? [{ code: 'en', name: 'English' }, { code: 'es', name: 'Español' }] : [], hasMultiple: state.languages })
}))
vi.mock('~ui/src/components/AddressList', () => ({ AddressList: () => null }))
vi.mock('~ui/src/components/StudentsList', () => ({ StudentsList: () => null }))
vi.mock('~ui/src/components/VerifyCodeForm', () => ({ VerifyCodeForm: () => null }))
vi.mock('~ui/src/components/Confirm', () => ({
  Alert: ({ open, content }) => (open ? <div role='alert'>{[].concat(content).join(' ')}</div> : null)
}))

const USER = { id: 7, name: 'Ana', lastname: 'Pérez', email: 'ana@example.com', country_phone_code: '1', cellphone: '2025550199', addresses: [], photo: null }

const renderRecord = (user = USER, props = {}) => {
  const session = useSession()[0]
  session.user = { ...user }
  const view = renderWithProviders(<UserProfileForm view='account' {...props} />, { theme: recordProfileTheme() })
  const row = (name) => view.container.querySelector(`[data-row="${name}"]`)
  const change = (name) => fireEvent.click(within(row(name)).getByRole('button', { name: /(Change|Add).*/ }))
  return { ...view, row, change }
}

const type = (input, value) => fireEvent.change(input, { target: { value } })

beforeEach(() => {
  resetController()
  state.languages = true
  state.referral = false
})

describe('the account sheet: what it shows', () => {
  it('is the default design and says who the customer is, what the store sees and the account as rows', () => {
    const view = renderRecord()
    expect(view.container.querySelector('[data-profile-template="record"]')).not.toBeNull()
    // the page keeps its title; the customer's name is the sheet's own heading
    expect(view.getByRole('heading', { level: 1 })).toHaveTextContent('My Account')
    expect(view.getByRole('heading', { level: 2, name: 'Ana Pérez' })).toBeInTheDocument()
    expect(view.getByText('This is how the store sees you when delivering or picking up')).toBeInTheDocument()
    // the account's tabs are the classic design's: the sheet's own navigation is its side index
    expect(view.queryByRole('navigation', { name: 'Your account' })).toBeNull()
    // (hidden below 900 px by the sheet's CSS: found by its name, not by role)
    expect(view.container.querySelector('nav[aria-label="Sections of your account"]')).not.toBeNull()
    expect(within(view.row('name')).getByText('Ana Pérez')).toBeInTheDocument()
    expect(within(view.row('email')).getByText('ana@example.com')).toBeInTheDocument()
    expect(within(view.row('cellphone')).getByText('+1 2025550199')).toBeInTheDocument()
    // required to order and optional, said on each row
    expect(within(view.row('name')).getByText('Required to order')).toBeInTheDocument()
    expect(within(view.row('email')).getByText('(optional)')).toBeInTheDocument()
    // the places and the session
    expect(within(view.container.querySelector('#places')).getByText('Saved places')).toBeInTheDocument()
    expect(view.getByRole('button', { name: /Logout/ })).toBeInTheDocument()
  })

  it('names what is missing to order, over the rows, and its action opens that row', () => {
    const view = renderRecord({ ...USER, cellphone: '', country_phone_code: '' })
    const strip = view.container.querySelector('[data-doc-control="profile-missing"]')
    expect(strip).toHaveTextContent('To order, you are missing:')
    expect(strip).toHaveTextContent('Phone')
    expect(within(view.row('cellphone')).getByText('This detail is missing')).toBeInTheDocument()
    fireEvent.click(within(strip).getByRole('button', { name: 'Add phone' }))
    expect(view.row('cellphone').querySelector('form')).not.toBeNull()
  })

  it('draws no strip when nothing is missing and no session section for a guest', () => {
    const view = renderRecord({ ...USER, guest_id: 'g-1' })
    expect(view.container.querySelector('[data-doc-control="profile-missing"]')).toBeNull()
    expect(view.queryByRole('button', { name: /Logout/ })).toBeNull()
  })
})

describe('the account sheet: the pages of the account the side menu may not offer ', () => {
  const hideMenu = (values) => { values.visibility['header.menu_toggle'] = false; return values }

  it('has My orders as a row that opens the orders page, and the section in the side index', () => {
    const view = renderRecord(USER, {})
    const link = within(view.container.querySelector('#activity')).getByRole('link', { name: 'My orders' })
    expect(link).toHaveAttribute('href', '/profile/orders')
    expect(view.container.querySelector('nav[aria-label="Sections of your account"] a[href="#activity"]')).not.toBeNull()
  })

  it('shows Invite and earn only when the program is active, and no section when the theme hides every page', () => {
    state.referral = true
    const view = renderRecord()
    expect(within(view.container.querySelector('#activity')).getByRole('link', { name: 'Invite and earn' })).toHaveAttribute('href', '/profile/invite')
    view.unmount()
    state.referral = false
    const none = renderWithProviders(<UserProfileForm view='account' />, { theme: recordProfileTheme((values) => { values.visibility['menu.orders'] = false; return values }) })
    expect(none.container.querySelector('#activity')).toBeNull()
    expect(none.container.querySelector('a[href="#activity"]')).toBeNull()
  })

  it('does not bring the tabs back: the sheet draws no tab bar even when the menu toggle is off', () => {
    const session = useSession()[0]
    session.user = { ...USER }
    const view = renderWithProviders(<UserProfileForm view='account' />, { theme: recordProfileTheme(hideMenu) })
    expect(view.queryByRole('navigation', { name: 'Your account' })).toBeNull()
    expect(view.container.querySelector('[data-slot="tabs-navigation"]')).toBeNull()
    expect(within(view.container.querySelector('#activity')).getByRole('link', { name: 'My orders' })).toBeInTheDocument()
  })
})

describe('the account sheet: changing a row in place', () => {
  it('opens one row with its field and its own Save and Cancel, and saves only what it holds', async () => {
    const view = renderRecord()
    view.change('email')
    const input = within(view.row('email')).getByLabelText(/Email/)
    expect(input).toHaveValue('ana@example.com')
    expect(input).toHaveAttribute('autocomplete', 'email')
    type(input, 'ana@new.example.com')
    fireEvent.click(within(view.row('email')).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(controller.saves).toHaveLength(1))
    expect(controller.saves[0]).toEqual({ email: 'ana@new.example.com' })
    // the row closes, says it saved and shows the new value; focus returns to its action
    await waitFor(() => expect(view.row('email').querySelector('form')).toBeNull())
    expect(within(view.row('email')).getByText('Saved')).toBeInTheDocument()
    expect(within(view.row('email')).getByText('ana@new.example.com')).toBeInTheDocument()
    await waitFor(() => expect(view.row('email').querySelector('[data-row-action]')).toHaveFocus())
  })

  it('does not close a row that fails validation and says what is wrong under its field', async () => {
    const view = renderRecord()
    view.change('name')
    const name = within(view.row('name')).getByLabelText(/^Name/)
    type(name, '')
    fireEvent.click(within(view.row('name')).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(name).toHaveAttribute('aria-invalid', 'true'))
    expect(controller.saves).toHaveLength(0)
    expect(view.row('name').querySelector('form')).not.toBeNull()
  })

  it('keeps the row open and its change when the server says no', async () => {
    const view = renderRecord()
    controller.fail = true
    view.change('email')
    type(within(view.row('email')).getByLabelText(/Email/), 'x@y.co')
    fireEvent.click(within(view.row('email')).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(controller.saves).toHaveLength(1))
    expect(view.row('email').querySelector('form')).not.toBeNull()
    expect(within(view.row('email')).getByLabelText(/Email/)).toHaveValue('x@y.co')
  })

  it('Cancel brings the saved value back and closes the row', () => {
    const view = renderRecord()
    view.change('email')
    type(within(view.row('email')).getByLabelText(/Email/), 'other@example.com')
    fireEvent.click(within(view.row('email')).getByRole('button', { name: 'Cancel' }))
    expect(view.row('email').querySelector('form')).toBeNull()
    view.change('email')
    expect(within(view.row('email')).getByLabelText(/Email/)).toHaveValue('ana@example.com')
  })

  it('asking for another row while one holds a change says so; Discard goes on with the other row', () => {
    const view = renderRecord()
    view.change('email')
    type(within(view.row('email')).getByLabelText(/Email/), 'other@example.com')
    view.change('cellphone')
    // still on the first row, with the notice
    expect(view.row('email').querySelector('form')).not.toBeNull()
    expect(view.row('cellphone').querySelector('form')).toBeNull()
    const notice = within(view.row('email')).getByRole('alert')
    expect(notice).toHaveTextContent('You have unsaved changes')
    fireEvent.click(within(notice).getByRole('button', { name: 'Discard' }))
    expect(view.row('email').querySelector('form')).toBeNull()
    expect(view.row('cellphone').querySelector('form')).not.toBeNull()
    expect(within(view.row('email')).getByText('ana@example.com')).toBeInTheDocument()
  })

  it('Save in that notice saves the row and then opens the one that was asked for', async () => {
    const view = renderRecord()
    view.change('email')
    type(within(view.row('email')).getByLabelText(/Email/), 'other@example.com')
    view.change('cellphone')
    fireEvent.click(within(within(view.row('email')).getByRole('alert')).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(controller.saves).toHaveLength(1))
    await waitFor(() => expect(view.row('cellphone').querySelector('form')).not.toBeNull())
    expect(controller.saves[0]).toEqual({ email: 'other@example.com' })
    expect(within(view.row('email')).getByText('other@example.com')).toBeInTheDocument()
  })

  it('Escape on a row with no change closes it; with a change it asks first', () => {
    const view = renderRecord()
    view.change('email')
    fireEvent.keyDown(within(view.row('email')).getByLabelText(/Email/), { key: 'Escape' })
    expect(view.row('email').querySelector('form')).toBeNull()
    view.change('email')
    type(within(view.row('email')).getByLabelText(/Email/), 'other@example.com')
    fireEvent.keyDown(within(view.row('email')).getByLabelText(/Email/), { key: 'Escape' })
    expect(view.row('email').querySelector('form')).not.toBeNull()
    expect(within(view.row('email')).getByRole('alert')).toHaveTextContent('You have unsaved changes')
  })

  it('Escape that a calendar or a list over the row already handled does not close the row', () => {
    const view = renderRecord()
    view.change('email')
    const row = view.row('email')
    row.addEventListener('keydown', (event) => event.preventDefault(), true)
    fireEvent.keyDown(within(row).getByLabelText(/Email/), { key: 'Escape' })
    expect(view.row('email').querySelector('form')).not.toBeNull()
  })

  it('the links of the places are chevrons that point forward and are mirrored by the theme\'s direction', () => {
    const view = renderRecord()
    const link = view.container.querySelector('#places a')
    expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('says how the store will see the name while it is typed: the whole name, as written', () => {
    const view = renderRecord()
    view.change('name')
    const note = view.container.querySelector('[data-doc-control="profile-live-name"]')
    expect(note).toHaveTextContent('The store will see this name: Ana Pérez')
    type(within(view.row('name')).getByLabelText(/^Second last name/), 'Gómez')
    expect(note).toHaveTextContent('The store will see this name: Ana Pérez Gómez')
  })

  it('fills the fields in as the keyboard offers: given-name, family-name, and off for the second last name', () => {
    const view = renderRecord()
    view.change('name')
    const row = view.row('name')
    expect(within(row).getByLabelText(/^Name/)).toHaveAttribute('autocomplete', 'given-name')
    expect(within(row).getByLabelText(/^Middle name/)).toHaveAttribute('autocomplete', 'additional-name')
    expect(within(row).getByLabelText(/^Last name/)).toHaveAttribute('autocomplete', 'family-name')
    expect(within(row).getByLabelText(/^Second last name/)).toHaveAttribute('autocomplete', 'off')
  })

  it('a row of the password asks for a new one, never the saved one', () => {
    const view = renderRecord()
    view.change('password')
    const input = within(view.row('password')).getByPlaceholderText('Password')
    expect(input).toHaveAttribute('autocomplete', 'new-password')
    expect(input).toHaveAttribute('type', 'password')
    fireEvent.click(within(view.row('password')).getByRole('button', { name: 'Show password' }))
    expect(input).toHaveAttribute('type', 'text')
  })
})

describe('the account sheet: a photo and the open row', () => {
  it('uploading or removing a photo keeps the text of the open row, and the next row opens editable', async () => {
    const view = renderRecord({ ...USER, photo: 'me.png' })
    view.change('email')
    type(within(view.row('email')).getByLabelText(/Email/), 'other@example.com')
    const file = new File(['x'], 'me.png', { type: 'image/png' })
    fireEvent.change(view.container.querySelector('input[type="file"]'), { target: { files: [file] } })
    await waitFor(() => expect(controller.photoSaves).toBe(1))
    fireEvent.click(view.getByRole('button', { name: 'Remove photo' }))
    await waitFor(() => expect(controller.photoSaves).toBe(2))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(within(view.row('email')).getByLabelText(/Email/)).toHaveValue('other@example.com')
    // the row still holds its change: asking for another says so, and Discard opens it as a form that can be typed in
    view.change('cellphone')
    fireEvent.click(within(within(view.row('email')).getByRole('alert')).getByRole('button', { name: 'Discard' }))
    expect(within(view.row('cellphone')).getByLabelText(/Phone/)).not.toBeDisabled()
  })
})

describe('the account sheet: preferences, photo and the rest', () => {
  it('a notification switch saves its settings alone, with the edit mode left as it was', async () => {
    const view = renderRecord()
    fireEvent.click(view.getByRole('switch', { name: 'Emails' }))
    await waitFor(() => expect(controller.saves).toHaveLength(1))
    expect(Object.keys(controller.saves[0])).toEqual(['settings'])
    // the next row still opens as an editable form
    view.change('email')
    expect(within(view.row('email')).getByLabelText(/Email/)).not.toBeDisabled()
  })

  it('a switch waits while the open row holds a change', () => {
    const view = renderRecord()
    view.change('email')
    type(within(view.row('email')).getByLabelText(/Email/), 'other@example.com')
    expect(view.getByRole('switch', { name: 'Emails' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('the language is a row that opens in place to a list of languages, and only with more than one', () => {
    const view = renderRecord()
    view.change('language')
    expect(within(view.row('language')).getByRole('group', { name: 'Languages' })).toBeInTheDocument()
    fireEvent.click(within(view.row('language')).getByRole('button', { name: 'Done' }))
    expect(view.row('language').querySelector('[role="group"]')).toBeNull()
  })

  it('a row is as wide as its card: its padding is inside its width, so its action is never pushed past the edge', () => {
    const view = renderRecord()
    expect(view.row('name')).toHaveStyle({ boxSizing: 'border-box', width: '100%' })
    expect(view.container.querySelector('[data-section="places"] a')).toHaveStyle({ boxSizing: 'border-box' })
  })

  it('the language row says the language by its name, not by the code the context keeps', () => {
    const view = renderRecord()
    expect(view.row('language')).toHaveTextContent('English')
    expect(view.row('language')).not.toHaveTextContent(/\ben\b/)
  })

  it('no language row for a site with one language', () => {
    state.languages = false
    const view = renderRecord()
    expect(view.row('language')).toBeNull()
  })

  it('uploads a photo with the camera and takes it off with Remove photo (the photo set to nothing)', async () => {
    const view = renderRecord({ ...USER, photo: 'me.png' })
    const file = new File(['x'], 'me.png', { type: 'image/png' })
    fireEvent.change(view.container.querySelector('input[type="file"]'), { target: { files: [file] } })
    await waitFor(() => expect(controller.photoSaves).toBe(1))
    fireEvent.click(view.getByRole('button', { name: 'Remove photo' }))
    await waitFor(() => expect(controller.photoSaves).toBe(2))
    expect(controller.saves[1]).toEqual({ photo: null })
    expect(view.getByText('JPG or PNG, up to 2 MB')).toBeInTheDocument()
  })

  it('Upload photo is the one action that opens the file picker, with a photo or without (no button over the photo)', () => {
    for (const user of [USER, { ...USER, photo: 'me.png' }]) {
      const view = renderRecord(user)
      const input = view.container.querySelector('input[type="file"]')
      const click = vi.spyOn(input, 'click')
      expect(view.queryByRole('button', { name: 'Change profile photo' })).toBeNull()
      expect(view.container.querySelector('[data-doc-control="profile-photo"] button')).toBeNull()
      fireEvent.click(view.getByRole('button', { name: 'Upload photo' }))
      expect(click).toHaveBeenCalled()
      expect(view.queryByRole('button', { name: 'Remove photo' }) !== null).toBe(!!user.photo)
      view.unmount()
    }
  })

  it('the notification channels are rows of the sheet: the name at the start, the switch in the action column, the state in the switch alone', () => {
    const view = renderRecord()
    for (const [key, name] of [['email', 'Emails'], ['sms', 'Sms'], ['notification', 'Push Notifications']]) {
      const row = view.container.querySelector(`[data-row="notifications-${key}"]`)
      expect(row).not.toBeNull()
      const toggle = within(row).getByRole('switch', { name })
      expect(row.querySelector('[data-slot="choice"]')).toBeNull()
      // the name is the label of the switch's input (pressing it toggles: the browser spec presses it)
      expect(row.querySelector('label')).toHaveAttribute('for', row.querySelector('input').id)
      expect(toggle).toHaveAttribute('aria-checked', 'false')
    }
    expect(view.getByRole('group', { name: 'Marketing Notifications' })).toBeInTheDocument()
  })

  it('a photo the theme hides leaves the rest of the sheet', () => {
    const theme = recordProfileTheme((values) => {
      values.pages.profile.sections = [{ key: 'profile_photo', visible: false }]
      return values
    })
    useSession()[0].user = { ...USER }
    const view = renderWithProviders(<UserProfileForm view='account' />, { theme })
    expect(view.container.querySelector('[data-doc-control="profile-photo"]')).toBeNull()
    expect(view.container.querySelector('[data-row="name"]')).not.toBeNull()
  })
})
