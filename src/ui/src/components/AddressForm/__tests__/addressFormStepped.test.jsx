import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { resetGoogleMapsFailed } from '~ui/hooks/useGoogleMapsFailed'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { AddressForm } from '../index'

const addressFixture = vi.hoisted(() => ({
  id: 1,
  address: '123 Main St',
  location: { lat: 40.7, lng: -74.0 }
}))

const formStateFixture = vi.hoisted(() => ({
  loading: false,
  changes: {}
}))

// What the mocked controller and contexts hand the UI, per test
const controllerFixture = vi.hoisted(() => ({
  address: null,
  isRequiredField: () => false,
  auth: false,
  configs: {}
}))

vi.mock('react-hook-form', () => ({
  useForm: () => ({
    register: vi.fn(),
    handleSubmit: (fn) => fn,
    formState: { errors: {} },
    errors: {},
    setValue: vi.fn(),
    watch: vi.fn(() => ({}))
  })
}))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ auth: controllerFixture.auth, user: {}, token: 'test-token' }, {}]
}))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: controllerFixture.configs }]
}))
vi.mock('~components/components/GoogleAutocompleteInput', () => ({
  AutocompleteInput: (props) => <input data-testid='google-autocomplete' id={props.id} className={props.className} style={props.style} placeholder={props.placeholder} />
}))
vi.mock('~components/components/GoogleMaps', () => ({
  GoogleMaps: () => <div data-testid='google-maps' />
}))
vi.mock('~ui/src/components/GoogleGpsButton', () => ({
  GoogleGpsButton: () => <button type='button'>GPS</button>
}))
// the real getGoogleMapImage builds the Mapbox failover's URL (implementation notes
// follow-up); Confirm's getTraduction (used by the save alert) stays real too
vi.mock('~ui/utils', async (importOriginal) => await importOriginal())

vi.mock('~components/components/AddressForm', () => ({
  AddressForm: ({ UIComponent, ...rest }) => (
    <UIComponent
      addressesList={[]}
      googleMapsControls={{ center: { lat: 0, lng: 0 }, zoom: 15 }}
      formState={formStateFixture}
      addressState={{ address: controllerFixture.address ?? addressFixture, loading: false }}
      isRequiredField={controllerFixture.isRequiredField}
      showField={() => true}
      updateChanges={vi.fn()}
      onCancel={vi.fn()}
      handleChangeInput={vi.fn()}
      saveAddress={vi.fn()}
      setIsEdit={vi.fn()}
      getSuggestedResult={vi.fn()}
      mapBoxSuggests={[]}
      retrieveSuggestResult={vi.fn()}
      {...rest}
    />
  )
}))

const setup = ({ changes = {}, loading = false, address = null, auth = false, configs = {}, isRequiredField = () => false } = {}) => {
  formStateFixture.changes = changes
  formStateFixture.loading = loading
  controllerFixture.address = address
  controllerFixture.auth = auth
  controllerFixture.configs = configs
  controllerFixture.isRequiredField = isRequiredField
}

const newAddress = { address: '' }
const picked = { address: '1 Elm St', location: { lat: 1, lng: 2 } }
const saveButton = (container) => container.querySelector('[data-doc-control="address-save"]')

// every render calls useGoogleMapsFailed; without a key (most of this
// file's tests) it fails the shared module state, so each test starts clean
beforeEach(() => resetGoogleMapsFailed())

const theme = themeWithValues()
const typed = { address: '1 Elm St' }
const render = (props = {}) => renderWithProviders(<AddressForm onCancel={vi.fn()} stepped {...props} />, { theme })
const useTyped = (container) => container.querySelector('[data-doc-control="address-use-typed"]')

// the list's "Map and list" design asks for a new address in two steps (the address, then its details)
describe('AddressForm, stepped', () => {
  beforeEach(() => setup({ address: newAddress, auth: true }))

  it('first step: only the address, with what to do next; no details, no tags, no save', () => {
    const { container, getByTestId, getByText, queryByText } = render()
    expect(getByTestId('google-autocomplete')).toBeInTheDocument()
    expect(getByText('Pick your address from the suggestions to add its details.')).toBeInTheDocument()
    expect(container.querySelector('.zipcode')).toBeNull()
    expect(container.querySelector('.address_notes')).toBeNull()
    expect(queryByText('Address labels')).toBeNull()
    expect(saveButton(container)).toBeNull()
    expect(container.querySelector('[data-doc-control="address-step-hint"]')).not.toBeNull()
  })

  it('second step: once an address with its place is chosen the details, the tags and the save come', () => {
    setup({ address: newAddress, auth: true, changes: picked })
    const { container, getByText, queryByText } = render()
    expect(container.querySelector('.zipcode input')).not.toBeNull()
    expect(container.querySelector('.address_notes textarea')).not.toBeNull()
    expect(getByText('Address labels')).toBeInTheDocument()
    expect(saveButton(container)).toBeEnabled()
    expect(queryByText('Pick your address from the suggestions to add its details.')).toBeNull()
  })

  it('the details stay once they came, even if the address is retyped and its place dropped', () => {
    setup({ address: newAddress, auth: true, changes: picked })
    const view = render()
    setup({ address: newAddress, auth: true, changes: { address: '1 Elm S' } })
    view.rerender(<AddressForm onCancel={vi.fn()} stepped />)
    expect(view.container.querySelector('.zipcode input')).not.toBeNull()
    expect(saveButton(view.container)).not.toBeNull()
  })

  it('an address being edited has its details from the start', () => {
    setup({ auth: true })
    const { container } = render()
    expect(container.querySelector('.zipcode input')).not.toBeNull()
    expect(saveButton(container)).toHaveTextContent('Update')
  })

  it('a typed address that was not chosen can go on with what was typed, where choosing is not required', () => {
    setup({ address: newAddress, auth: true, changes: typed })
    const { container, getByText } = render()
    // the save would geocode what was typed; the button is not offered while the address is empty
    expect(saveButton(container)).toBeNull()
    fireEvent.click(getByText('Use what I typed'))
    expect(saveButton(container)).toBeEnabled()
    expect(container.querySelector('.zipcode input')).not.toBeNull()
  })

  it('no way to go on with what was typed when the site requires choosing a suggestion, nor with nothing typed', () => {
    setup({ address: newAddress, auth: true, changes: typed, configs: { google_autocomplete_selection_required: { value: '1' } } })
    const required = render()
    expect(useTyped(required.container)).toBeNull()
    required.unmount()

    setup({ address: newAddress, auth: true })
    const empty = render()
    expect(useTyped(empty.container)).toBeNull()
  })

  it('without stepped the form is whole from the start, as before', () => {
    setup({ address: newAddress, auth: true })
    const { container, getByText } = renderWithProviders(<AddressForm onCancel={vi.fn()} />, { theme })
    expect(container.querySelector('.zipcode input')).not.toBeNull()
    expect(getByText('Address labels')).toBeInTheDocument()
    expect(saveButton(container)).toBeDisabled()
    expect(useTyped(container)).toBeNull()
  })
})
