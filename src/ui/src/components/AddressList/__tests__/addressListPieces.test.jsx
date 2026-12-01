import React from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { componentVars } from '~ui/src/design-system/lib/componentVars'
import { AddressList } from '../index'
import { whenLoaded } from './loadableNow'

// implementation notesthe buttons of the list (search, continue, add) are the design system's Button.

const list = vi.hoisted(() => ({ addresses: [], actionLoading: false }))

vi.mock('~ui/src/components/AddressForm', () => ({ AddressForm: () => <div data-testid='address-form' /> }))
vi.mock('~ui/src/components/NotFoundSource', () => ({ NotFoundSource: ({ children }) => <div data-testid='not-found'>{children}</div> }))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{ options: { type: 1, address: {} }, loading: false, carts: {} }, { refreshOrderOptions: vi.fn() }]
}))
vi.mock('~components/components/AddressList', () => ({
  AddressList: ({ UIComponent, ...rest }) => (
    <UIComponent
      actionStatus={{ loading: list.actionLoading, error: null }}
      addressList={{ loading: false, addresses: list.addresses }}
      handleDelete={vi.fn()}
      setAddressList={vi.fn()}
      handleSetDefault={vi.fn()}
      isModal
      {...rest}
    />
  )
}))

const theme = themeWithValues()
const HOME = { id: 1, address: '123 Main St', tag: 'home', location: { lat: 1, lng: 1 } }
const OFFICE = { id: 2, address: '9 Elm Rd', tag: 'office', default: true, location: { lat: 2, lng: 2 } }
const varOf = (el, name) => el.style.getPropertyValue(name)
const expectLook = (button, options) => {
  const vars = componentVars(theme, 'button', options)
  ;['--ui-button-height', '--ui-button-background', '--ui-button-border', '--ui-button-color'].forEach((name) => {
    expect(varOf(button, name)).toBe(vars[name] ?? '')
  })
}
const render = (props = {}, addresses = [HOME, OFFICE], activeTheme = theme) => {
  list.addresses = addresses
  list.actionLoading = false
  return renderWithProviders(<AddressList {...props} />, { theme: activeTheme })
}

// the designs load on demand (loadable): the first test waits for them
vi.mock('@loadable/component', async () => ({ default: (await import('./loadableNow')).loadableNow }))
beforeAll(() => whenLoaded())

describe('AddressList: its buttons are the base Button', () => {
  it('"Add address" (profile): primary solid md, beside the count of the list', async () => {
    const { container, findByRole, getByTestId } = render({ isProfile: true })
    const add = await findByRole('button', { name: 'Add address' })
    expect(add).toBe(container.querySelector('[data-doc-control="address-add"]'))
    expect(add).toHaveAttribute('data-slot', 'button')
    expect(add).toHaveAttribute('type', 'button')
    expect(add).not.toHaveAttribute('aria-busy')
    expectLook(add, { size: 'md', color: 'primary', appearance: 'solid' })
    fireEvent.click(add)
    expect(getByTestId('address-form')).toBeInTheDocument()
  })

  it('"Continue with" (default address): primary solid md at full width', () => {
    const { getByRole } = render({ isEnableContinueButton: true })
    const next = getByRole('button', { name: 'Continue with: 9 Elm Rd' })
    expect(next).toHaveAttribute('data-slot', 'button')
    expect(next.className).toContain('ui:w-full')
    expectLook(next, { size: 'md', color: 'primary', appearance: 'solid' })
  })

  it('"Add New Address" (picker): outline lg, primary; secondary beside "Continue with"', () => {
    const plain = render()
    const add = plain.getByRole('button', { name: 'Add New Address' })
    expect(add).toHaveAttribute('data-slot', 'button')
    expectLook(add, { size: 'lg', color: 'primary', appearance: 'outline' })
    expect(cssFor(add.parentElement)).toContain('min-width:12ch')
    plain.unmount()

    const next = render({ isEnableContinueButton: true })
    expectLook(next.getByRole('button', { name: 'Add New Address' }), { size: 'lg', color: 'secondary', appearance: 'outline' })
  })

  it('"Add New Address" (empty list in a product form): primary solid lg', () => {
    const { getByRole } = render({ isProductForm: true }, [])
    const add = getByRole('button', { name: 'Add New Address' })
    expect(add).toHaveAttribute('data-slot', 'button')
    expectLook(add, { size: 'lg', color: 'primary', appearance: 'solid' })
  })

  // the product's modal passes isProfile too; it keeps the compact button, not the profile's page
  it('"Add New Address" also when the product form passes isProfile (not the profile page)', () => {
    const { getByRole, queryByTestId } = render({ isProductForm: true, isProfile: true }, [])
    const add = getByRole('button', { name: 'Add New Address' })
    expectLook(add, { size: 'lg', color: 'primary', appearance: 'solid' })
    expect(queryByTestId('address-form')).not.toBeInTheDocument()
  })

  it('asks for a first address in the empty profile with the form itself, not a button that opens it', async () => {
    const { findByTestId, queryByRole, queryByTestId } = render({ isProfile: true }, [])
    expect(await findByTestId('address-form')).toBeInTheDocument()
    expect(queryByRole('button', { name: 'Add address' })).not.toBeInTheDocument()
    expect(queryByTestId('not-found')).not.toBeInTheDocument()
  })

  it('honors the add-address visibility in the empty profile: the notice, no form', () => {
    const hidden = themeWithValues(values => {
      values.visibility['address.add_button'] = false
    })
    const { getByTestId, queryByRole, queryByTestId } = render({ isProfile: true }, [], hidden)
    expect(getByTestId('not-found')).toBeInTheDocument()
    expect(queryByTestId('address-form')).not.toBeInTheDocument()
    expect(queryByRole('button', { name: 'Add address' })).not.toBeInTheDocument()
  })

  it('no button of the list is a legacy styled button', async () => {
    const { container, findByRole } = render({ isProfile: true, isEnableContinueButton: true })
    await findByRole('radiogroup')
    ;[...container.querySelectorAll('button')]
      .forEach((button) => expect(button).toHaveAttribute('data-slot', 'button'))
  })
})
