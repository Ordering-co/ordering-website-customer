import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { useSession } from '~components/contexts/SessionContext'
import { UserProfileForm } from '../index'
import { classicProfileTheme } from './profileThemes'
import { controller, resetController } from './profileController'

// The classic profile, refined (implementation notes, `classic`): one form with a label over every field, the name in a group with
// the note of how the store will see it, one Save changes, and the account's tabs. The details form is the real one.

vi.unmock('~ui/utils')

// jsdom has no PointerEvent, which Base UI builds to click its hidden input
if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

const state = vi.hoisted(() => ({ languages: true, requireMiddle: false }))

vi.mock('~components/components/UserFormDetails', async () => {
  const { UserFormDetails } = await import('./profileController')
  return { UserFormDetails }
})
vi.mock('~components/contexts/ValidationsFieldsContext', async () => {
  const { checkoutFields } = await import('./profileController')
  return { useValidationFields: () => [{ loading: false, fields: { checkout: checkoutFields(state.requireMiddle ? { middle_name: { required: true } } : {}) } }, {}] }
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
  useEnabledLanguages: () => ({ loading: false, languages: [], hasMultiple: state.languages })
}))
vi.mock('~ui/src/components/AddressList', () => ({ AddressList: () => <h1>Saved places list</h1> }))
vi.mock('~ui/src/components/StudentsList', () => ({ StudentsList: () => null }))
vi.mock('~ui/src/components/VerifyCodeForm', () => ({ VerifyCodeForm: () => null }))
vi.mock('~ui/src/components/Confirm', () => ({
  Alert: ({ open, content }) => (open ? <div role='alert'>{[].concat(content).join(' ')}</div> : null)
}))

const USER = { id: 7, name: 'Ana', lastname: 'Pérez', email: 'ana@example.com', country_phone_code: '1', cellphone: '2025550199', addresses: [], photo: 'me.png' }

const renderClassic = (view = 'account', user = USER) => {
  useSession()[0].user = { ...user }
  return renderWithProviders(<UserProfileForm view={view} />, { theme: classicProfileTheme() })
}
const type = (input, value) => fireEvent.change(input, { target: { value } })

beforeEach(() => {
  resetController()
  state.languages = true
  state.requireMiddle = false
})

describe('the classic profile: the form', () => {
  it('the account tabs over a title, the photo beside one card with the form in groups', () => {
    const view = renderClassic()
    expect(view.container.querySelector('[data-profile-template="classic"]')).not.toBeNull()
    expect(view.getByRole('navigation', { name: 'Your account' })).toBeInTheDocument()
    expect(view.getByRole('heading', { level: 1 })).toHaveTextContent('My Account')
    const card = view.container.querySelector('.user-form')
    expect(within(card).getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Your name', 'Contact', 'Password'])
    expect(view.container.querySelector('[data-doc-control="profile-photo"]')).not.toBeNull()
  })

  it('a label over every field, each saying whether the order asks for it', () => {
    const view = renderClassic()
    const card = view.container.querySelector('.user-form')
    const labelOf = (text) => within(card).getByText(text, { selector: 'label' })
    expect(labelOf('Name')).toHaveTextContent('Required to order')
    expect(labelOf('Middle name')).toHaveTextContent('(optional)')
    expect(labelOf('Last name')).toHaveTextContent('Required to order')
    expect(labelOf('Second last name')).toHaveTextContent('(optional)')
    expect(labelOf('Email')).toHaveTextContent('Required to order')
    expect(within(card).getByLabelText(/Phone/)).toBeInTheDocument()
  })

  it('names how the store will see the name, and follows the typing', () => {
    const view = renderClassic()
    const note = view.container.querySelector('[data-doc-control="profile-live-name"]')
    expect(note).toHaveTextContent('The store will see this name: Ana Pérez')
    type(within(view.container).getByLabelText(/^Second last name/), 'Gómez')
    expect(note).toHaveTextContent('The store will see this name: Ana Pérez Gómez')
  })

  it('Save changes says when there is nothing to save, then saves what was changed and says it did', async () => {
    const view = renderClassic()
    const save = view.container.querySelector('[data-doc-control="profile-save"]')
    expect(save).toHaveTextContent('No changes')
    expect(save).toBeDisabled()
    type(within(view.container).getByLabelText(/^Email/), 'ana@new.example.com')
    expect(save).toHaveTextContent('Save changes')
    expect(save).toBeEnabled()
    fireEvent.click(save)
    await waitFor(() => expect(controller.saves).toEqual([{ email: 'ana@new.example.com' }]))
    expect(await view.findByText('Changes saved')).toBeInTheDocument()
  })

  it('Discard brings every field back to what is saved', () => {
    const view = renderClassic()
    type(within(view.container).getByLabelText(/^Email/), 'other@example.com')
    fireEvent.click(view.getByRole('button', { name: 'Discard' }))
    expect(within(view.container).getByLabelText(/^Email/)).toHaveValue('ana@example.com')
    expect(view.container.querySelector('[data-doc-control="profile-save"]')).toHaveTextContent('No changes')
  })

  it('a required field left empty is not sent: it says what is wrong under it', async () => {
    const view = renderClassic()
    const name = within(view.container).getByLabelText(/^Name/)
    type(name, '')
    fireEvent.click(view.container.querySelector('[data-doc-control="profile-save"]'))
    await waitFor(() => expect(name).toHaveAttribute('aria-invalid', 'true'))
    expect(controller.saves).toHaveLength(0)
  })

  it('the password is a row until it is changed, and asks for a new one', () => {
    const view = renderClassic()
    expect(view.queryByPlaceholderText('Password')).toBeNull()
    fireEvent.click(view.getByRole('button', { name: 'Change password' }))
    expect(view.getByPlaceholderText('Password')).toHaveAttribute('autocomplete', 'new-password')
    fireEvent.click(within(view.container.querySelector('.user-form')).getByRole('button', { name: 'Cancel' }))
    expect(view.queryByPlaceholderText('Password')).toBeNull()
  })

  it('fills the fields in as the keyboard offers ', () => {
    const view = renderClassic()
    const form = view.container.querySelector('.user-form')
    expect(within(form).getByLabelText(/^Name/)).toHaveAttribute('autocomplete', 'given-name')
    expect(within(form).getByLabelText(/^Last name/)).toHaveAttribute('autocomplete', 'family-name')
    expect(within(form).getByLabelText(/^Email/)).toHaveAttribute('autocomplete', 'email')
    expect(within(form).getByLabelText(/^Second last name/)).toHaveAttribute('autocomplete', 'off')
  })

  it('names what the stores still ask of the account, and shows Logout', () => {
    const view = renderClassic('account', { ...USER, cellphone: '', country_phone_code: '' })
    expect(view.container.querySelector('[data-doc-control="profile-missing"]')).toHaveTextContent('To order, you are missing: Phone')
    expect(view.getByRole('button', { name: /Logout/ })).toBeInTheDocument()
  })

  it('Remove photo takes the photo off (the photo set to nothing) and only with a photo', async () => {
    const view = renderClassic()
    fireEvent.click(view.getByRole('button', { name: 'Remove photo' }))
    await waitFor(() => expect(controller.photoSaves).toBe(1))
    expect(controller.saves[0]).toEqual({ photo: null })
    const without = renderClassic('account', { ...USER, photo: null })
    expect(without.queryByRole('button', { name: 'Remove photo' })).toBeNull()
  })
})

describe('what the profile validates, and what the order adds to it', () => {
  it('the email is required as it always was (outside a customer being edited), and its label says so', async () => {
    const view = renderClassic()
    const email = within(view.container).getByLabelText(/^Email/)
    expect(within(view.container.querySelector('.user-form')).getByText('Email', { selector: 'label' })).toHaveTextContent('Required to order')
    type(email, '')
    fireEvent.click(view.container.querySelector('[data-doc-control="profile-save"]'))
    await waitFor(() => expect(email).toHaveAttribute('aria-invalid', 'true'))
    expect(controller.saves).toEqual([])
  })

  it('what the order being made asks for is added to it: a field the controller does not require becomes required', async () => {
    state.requireMiddle = true
    const view = renderClassic()
    const middle = within(view.container).getByLabelText(/^Middle name/)
    expect(within(view.container.querySelector('.user-form')).getByText('Middle name', { selector: 'label' })).toHaveTextContent('Required to order')
    // (something else changed, so there is something to save; the middle name is empty)
    type(within(view.container).getByLabelText(/^Email/), 'other@example.com')
    fireEvent.click(view.container.querySelector('[data-doc-control="profile-save"]'))
    await waitFor(() => expect(middle).toHaveAttribute('aria-invalid', 'true'))
    expect(controller.saves).toEqual([])
  })

  it('and never takes one away: a field the controller requires stays required when the order does not ask for it', async () => {
    const view = renderClassic()
    const name = within(view.container).getByLabelText(/^Name/)
    type(name, '')
    fireEvent.click(view.container.querySelector('[data-doc-control="profile-save"]'))
    await waitFor(() => expect(name).toHaveAttribute('aria-invalid', 'true'))
  })
})

describe('what is not saved stays unsaved (implementation notes review)', () => {
  it('opening Notifications or Language with a name being edited sends nothing', async () => {
    const view = renderClassic()
    type(within(view.container).getByLabelText(/^Name/), 'Anita')
    view.rerender(<UserProfileForm view='notifications' />)
    expect(view.getByRole('group', { name: 'Marketing Notifications' })).toBeInTheDocument()
    view.rerender(<UserProfileForm view='language' />)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(controller.saves).toEqual([])
  })

  it('a notification switch sends its settings alone (the edit of a name left unsaved is not in it)', async () => {
    const view = renderClassic()
    type(within(view.container).getByLabelText(/^Name/), 'Anita')
    view.rerender(<UserProfileForm view='notifications' />)
    fireEvent.click(view.getByRole('switch', { name: 'Emails' }))
    await waitFor(() => expect(controller.saves).toHaveLength(1))
    expect(Object.keys(controller.saves[0])).toEqual(['settings'])
  })

  it('Discard brings the fields back without saving anything or saying it saved', async () => {
    const view = renderClassic()
    type(within(view.container).getByLabelText(/^Email/), 'other@example.com')
    fireEvent.click(view.getByRole('button', { name: 'Discard' }))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(controller.saves).toEqual([])
    expect(view.queryByText('Changes saved')).toBeNull()
  })

  it('a photo uploaded or removed keeps what is typed in the form', async () => {
    const view = renderClassic()
    type(within(view.container).getByLabelText(/^Email/), 'other@example.com')
    fireEvent.click(view.getByRole('button', { name: 'Remove photo' }))
    await waitFor(() => expect(controller.photoSaves).toBe(1))
    expect(controller.saves[0]).toEqual({ photo: null })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(within(view.container).getByLabelText(/^Email/)).toHaveValue('other@example.com')
    expect(view.container.querySelector('[data-doc-control="profile-save"]')).toHaveTextContent('Save changes')
  })
})

describe('the profile views', () => {
  it('Language always draws the choice: the list of languages, never the account\'s form', () => {
    const view = renderClassic('language')
    expect(view.getByRole('heading', { level: 1 })).toHaveTextContent('Languages')
    expect(view.getByRole('group', { name: 'Languages' })).toBeInTheDocument()
    expect(view.container.querySelector('.user-form form')).toBeNull()
    expect(view.container.querySelector('[data-doc-control="profile-form"]')).toBeNull()
  })

  it('Language with one language says so instead of showing the account form', () => {
    state.languages = false
    const view = renderClassic('language')
    expect(view.getByText('This store is available in one language only.')).toBeInTheDocument()
    expect(view.container.querySelector('[data-doc-control="profile-form"]')).toBeNull()
  })

  it('Notifications keep their switches and the tab of the view is the current one', () => {
    const view = renderClassic('notifications')
    expect(view.getByRole('group', { name: 'Marketing Notifications' })).toBeInTheDocument()
    expect(view.getByTitle('Notifications')).toHaveAttribute('aria-current', 'page')
  })

  it('Saved places loads its list when the view is opened', async () => {
    const session = useSession()[0]
    session.user = { ...USER, addresses: [{ id: 1, address: '1 Main St' }] }
    const view = renderWithProviders(<UserProfileForm view='savedPlaces' />, { theme: classicProfileTheme() })
    expect(await view.findByText('Saved places list', {}, { timeout: 15000 })).toBeInTheDocument()
    expect(view.getByTitle('Saved places')).toHaveAttribute('aria-current', 'page')
  }, 30000)
})
