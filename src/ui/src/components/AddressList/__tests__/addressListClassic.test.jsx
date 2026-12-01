import React from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { AddressList } from '../index'
import { whenLoaded } from './loadableNow'
import { searchOnScreen } from '../../../../../__tests__/helpers/searchScreen'

// the refined list (`classic`) of the profile's saved addresses

const handleSetDefault = vi.fn()
const handleDelete = vi.fn()
const loadAddresses = vi.fn()
const saved = vi.hoisted(() => ({ addresses: null, error: null }))
const order = vi.hoisted(() => ({ loading: false }))

vi.mock('~ui/src/components/AddressForm', () => ({
  // (with a field of its own: what is typed in it must survive a reload of the list)
  AddressForm: (props) => {
    const [text, setText] = React.useState('')
    return (
      <div data-testid='address-form' data-stepped={String(!!props.stepped)} data-editing={String(!!props.address?.id)}>
        <input aria-label='typed' value={text} onChange={(event) => setText(event.target.value)} />
      </div>
    )
  }
}))
vi.mock('~ui/src/components/NotFoundSource', () => ({
  NotFoundSource: ({ children, content }) => <div data-testid='not-found'>{content}{children}</div>
}))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{ options: { type: 1, address: {} }, loading: order.loading, carts: {} }, { refreshOrderOptions: vi.fn() }]
}))
vi.mock('~components/components/AddressList', () => ({
  AddressList: ({ UIComponent, ...rest }) => (
    <UIComponent
      actionStatus={{ loading: false, error: null }}
      addressList={{ loading: false, error: saved.error, addresses: saved.addresses }}
      handleDelete={handleDelete}
      setAddressList={vi.fn()}
      handleSetDefault={handleSetDefault}
      loadAddresses={loadAddresses}
      isModal
      {...rest}
    />
  )
}))

const HOME = { id: 1, address: '123 Main St, Springfield, IL 62701, USA', tag: 'home', address_notes: 'Ring twice', location: { lat: 1, lng: 1 } }
const OFFICE = { id: 2, address: '9 Elm Rd, Springfield, IL 62702, USA', tag: 'office', default: true, location: { lat: 2, lng: 2 } }
const more = (count) => Array.from({ length: count }, (_, i) => ({ id: 10 + i, address: `${i + 1} Oak Ave, Shelbyville, IL, USA`, tag: 'other', location: { lat: 3 + i, lng: 3 } }))
const theme = themeWithValues()
const renderProfile = (props = {}, activeTheme = theme) => renderWithProviders(<AddressList isModal isProfile titleAs='h1' title='Saved places' {...props} />, { theme: activeTheme })
const withVisibility = (visibility) => themeWithValues((values) => {
  Object.assign(values.visibility, visibility)
  return values
})

beforeEach(() => {
  saved.addresses = [{ ...HOME }, { ...OFFICE }]
  saved.error = null
  order.loading = false
  handleSetDefault.mockClear()
  handleDelete.mockClear()
  loadAddresses.mockClear()
  window.innerWidth = 1024
})

// the designs load on demand (loadable): the first test waits for them
vi.mock('@loadable/component', async () => ({ default: (await import('./loadableNow')).loadableNow }))
beforeAll(() => whenLoaded())

describe('the refined list (classic)', () => {
  it('is the design of a theme that chose nothing, and it never loads Google Maps', async () => {
    const { container, findByRole } = renderProfile()
    await findByRole('radiogroup')
    expect(container.querySelector('[data-doc-template="classic"]')).not.toBeNull()
    expect(container.querySelector('[data-doc-template="map_list"]')).toBeNull()
    expect(document.getElementById('google-maps-sdk')).toBeNull()
  })

  it('one title (the page\'s h1), the count, "Add address", and a card per address: the one in use first', async () => {
    const { findByRole, getAllByRole, getByText } = renderProfile()
    const group = await findByRole('radiogroup', { name: 'Address to order with' })
    expect(getAllByRole('heading').map((h) => `${h.tagName}:${h.textContent}`)).toEqual(['H1:Saved places'])
    expect(getByText('2 saved addresses')).toBeInTheDocument()
    const cards = group.querySelectorAll('[data-doc-control="address-item"]')
    expect(cards).toHaveLength(2)
    expect(cards[0]).toHaveAttribute('data-doc-default', 'true')
    expect(cards[0]).toHaveTextContent('Office')
    expect(cards[0]).toHaveTextContent('Used for ordering')
    expect(cards[1]).toHaveTextContent('Home')
    expect(cards[1]).not.toHaveTextContent('Used for ordering')
  })

  it('the page\'s title keeps the theme\'s h1 typography', async () => {
    const { findByRole } = renderProfile()
    const h1 = await findByRole('heading', { level: 1, name: 'Saved places' })
    expect(h1).toHaveStyle({ fontSize: `${theme.values.tokens.typography.h1.size}px` })
  })

  it('an address is two lines (the street, then the rest) and its notes; the tag has its icon', async () => {
    const { findByRole } = renderProfile()
    const group = await findByRole('radiogroup')
    const home = group.querySelectorAll('[data-doc-control="address-item"]')[1]
    const lines = [...home.querySelectorAll('p span[dir="auto"]')].map((line) => line.textContent)
    expect(lines).toEqual(['123 Main St', 'Springfield, IL 62701, USA', 'Ring twice'])
    expect(home.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  })

  it('Edit and Delete are words, each named by its address for a screen reader', async () => {
    const { findByRole } = renderProfile()
    const edit = await findByRole('button', { name: 'Edit: Home' })
    const del = await findByRole('button', { name: 'Delete: Home' })
    expect(edit).toHaveTextContent('Edit')
    expect(del).toHaveTextContent('Delete')
    expect(edit).toHaveAttribute('data-slot', 'button')
    expect(del).toHaveAttribute('data-slot', 'button')
  })

  it('the circle is the one way to choose: picking another address makes it the default; the one in use picks nothing', async () => {
    const { findByRole } = renderProfile()
    const home = await findByRole('radio', { name: 'Use for ordering: Home' })
    const office = await findByRole('radio', { name: 'Use for ordering: Office' })
    expect(office).toHaveAttribute('aria-checked', 'true')
    expect(home).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(office)
    expect(handleSetDefault).not.toHaveBeenCalled()
    fireEvent.click(home)
    expect(handleSetDefault).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }), undefined)
    // the rest of the card picks nothing
    handleSetDefault.mockClear()
    fireEvent.click(screen.getByText('123 Main St'))
    expect(handleSetDefault).not.toHaveBeenCalled()
  })

  it('the group is one tab stop; the arrows move the focus without picking', async () => {
    const { findAllByRole } = renderProfile()
    const radios = await findAllByRole('radio')
    expect(radios.map((radio) => radio.getAttribute('tabindex'))).toEqual(['0', '-1'])
    radios[0].focus()
    fireEvent.keyDown(radios[0], { key: 'ArrowDown' })
    expect(document.activeElement).toBe(radios[1])
    fireEvent.keyDown(radios[1], { key: 'End' })
    expect(document.activeElement).toBe(radios[1])
    fireEvent.keyDown(radios[1], { key: 'Home' })
    expect(document.activeElement).toBe(radios[0])
    expect(handleSetDefault).not.toHaveBeenCalled()
  })

  it('a theme that hides the tags (address.icons) shows the street where the name was, and no tag icon', async () => {
    const { findByRole, container } = renderProfile({}, withVisibility({ 'address.icons': false }))
    await findByRole('radio', { name: 'Use for ordering: 9 Elm Rd' })
    expect(container.querySelector('[data-doc-control="address-item"] b')).toBeNull()
    expect(screen.queryByText('Office')).toBeNull()
  })

  it('the internal number and the zipcode only where the theme shows them (address.list_details)', async () => {
    saved.addresses = [{ ...HOME, address: '123 Main St, Springfield, USA', zipcode: '62701', internal_number: 'Apt 4B' }]
    const hidden = renderProfile()
    await hidden.findByRole('radiogroup')
    expect(hidden.queryByText('123 Main St')).toBeInTheDocument()
    expect(hidden.queryByText(/Apt 4B/)).toBeNull()
    hidden.unmount()
    const shown = renderProfile({}, withVisibility({ 'address.list_details': true }))
    expect(await shown.findByText('123 Main St, Apt 4B')).toBeInTheDocument()
    expect(shown.getByText('Springfield, USA 62701')).toBeInTheDocument()
  })
})

describe('the search over a long list', () => {
  // the search is a field that opens its own screen : the list narrows when the search is sent
  const field = (view) => view.findByRole('textbox', { name: /^Search your addresses/ })

  it('only from the sixth address; it narrows by tag, street, city or notes, with no accents', async () => {
    saved.addresses = [{ ...HOME }, { ...OFFICE }, ...more(3)]
    const five = renderProfile()
    await five.findByRole('radiogroup')
    expect(five.queryByRole('textbox', { name: 'Search your addresses' })).toBeNull()
    five.unmount()

    saved.addresses = [{ ...HOME, address_notes: 'Portón verde' }, { ...OFFICE }, ...more(4)]
    const view = renderProfile()
    const search = await field(view)
    await searchOnScreen(search, 'porton')
    expect(view.getAllByRole('radio')).toHaveLength(1)
    await searchOnScreen(search, 'shelbyville')
    expect(view.getAllByRole('radio')).toHaveLength(4)
    await searchOnScreen(search, 'office')
    expect(view.getAllByRole('radio')).toHaveLength(1)
  })

  it('typing narrows nothing until it is sent; the screen suggests the addresses that match and counts them', async () => {
    saved.addresses = [{ ...HOME }, { ...OFFICE }, ...more(4)]
    const view = renderProfile()
    fireEvent.click(await field(view))
    const input = await view.findByRole('searchbox')
    fireEvent.change(input, { target: { value: 'office' } })
    expect(view.getByRole('button', { name: /See results \(1\)/ })).toBeInTheDocument()
    expect(view.getAllByRole('radio', { hidden: true })).toHaveLength(6)
  })

  it('nothing found says so, names the search and gives a way out', async () => {
    saved.addresses = [{ ...HOME }, { ...OFFICE }, ...more(4)]
    const view = renderProfile()
    await searchOnScreen(await field(view), 'zzz')
    expect(view.getByText('No address matches “zzz”.')).toBeInTheDocument()
    fireEvent.click(view.getByRole('button', { name: 'Clear search' }))
    expect(view.getAllByRole('radio')).toHaveLength(6)
  })

  it('the X of the field takes the search away', async () => {
    saved.addresses = [{ ...HOME }, { ...OFFICE }, ...more(4)]
    const view = renderProfile()
    await searchOnScreen(await field(view), 'office')
    expect(view.getAllByRole('radio')).toHaveLength(1)
    fireEvent.click(view.getByRole('button', { name: 'Remove search' }))
    expect(view.getAllByRole('radio')).toHaveLength(6)
  })
})

describe('delete', () => {
  it('asks in a window that names the address and says it cannot be undone; Cancel keeps it', async () => {
    const { findByRole } = renderProfile()
    fireEvent.click(await findByRole('button', { name: 'Delete: Home' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete “Home”?' })
    expect(within(dialog).getByText('123 Main St')).toBeInTheDocument()
    expect(within(dialog).getByText('This can\'t be undone.')).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(handleDelete).not.toHaveBeenCalled()
  })

  it('"Delete address" deletes it', async () => {
    const { findByRole } = renderProfile()
    fireEvent.click(await findByRole('button', { name: 'Delete: Home' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete address' }))
    expect(handleDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }))
  })

  it('the one in use cannot be deleted before choosing another: the window says so and offers to choose', async () => {
    const { findByRole } = renderProfile()
    fireEvent.click(await findByRole('button', { name: 'Delete: Office' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete “Office”?' })
    expect(within(dialog).getByText('It\'s the address you order with. Choose another one before deleting it.')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Delete address' })).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Choose another first' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(handleDelete).not.toHaveBeenCalled()
  })

  it('the only address, which is the one in use, cannot go either: the window says to add another first, with "Add address" at hand', async () => {
    saved.addresses = [{ ...OFFICE }]
    const { findByRole } = renderProfile()
    fireEvent.click(await findByRole('button', { name: 'Delete: Office' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete “Office”?' })
    expect(within(dialog).getByText('It\'s the address you order with. Add another one before deleting it.')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Delete address' })).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add address' }))
    expect(handleDelete).not.toHaveBeenCalled()
    // the add window opens in its place
    expect(await screen.findByRole('dialog', { name: 'Add address' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Delete “Office”?' })).toBeNull())
  })

  it('where the store hides adding, the only address\'s window has no "Add address" and still cannot delete', async () => {
    saved.addresses = [{ ...OFFICE }]
    const { findByRole } = renderProfile({}, withVisibility({ 'address.add_button': false }))
    fireEvent.click(await findByRole('button', { name: 'Delete: Office' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).queryByRole('button', { name: 'Add address' })).toBeNull()
    expect(within(dialog).queryByRole('button', { name: 'Delete address' })).toBeNull()
  })
})

describe('add and edit', () => {
  it('"Add address" opens the form in a window titled "Add address"; its close goes back to the list', async () => {
    const { findByRole } = renderProfile()
    fireEvent.click(await findByRole('button', { name: 'Add address' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add address' })
    expect(within(dialog).getByTestId('address-form')).toHaveAttribute('data-stepped', 'false')
    expect(within(dialog).getByTestId('address-form')).toHaveAttribute('data-editing', 'false')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('"Edit" opens the saved address in a window titled "Edit address"', async () => {
    const { findByRole } = renderProfile()
    fireEvent.click(await findByRole('button', { name: 'Edit: Home' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit address' })
    expect(within(dialog).getByTestId('address-form')).toHaveAttribute('data-editing', 'true')
  })

  it('a theme that hides the add button (address.add_button) has no "Add address" and no direct form', async () => {
    const { findByRole, queryByRole } = renderProfile({}, withVisibility({ 'address.add_button': false }))
    await findByRole('radiogroup')
    expect(queryByRole('button', { name: 'Add address' })).toBeNull()
  })
})

describe('the states', () => {
  it('no address: the form itself in a card asks for the first one (no empty notice, no window)', async () => {
    saved.addresses = []
    const { findByTestId, queryByTestId, getByRole } = renderProfile()
    expect((await findByTestId('address-form')).closest('section')).toHaveAccessibleName('Where should we deliver your order?')
    expect(queryByTestId('not-found')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(getByRole('heading', { level: 2 })).toHaveTextContent('Where should we deliver your order?')
  })

  it('the first-address form stays mounted, with what was typed, while the order reloads', async () => {
    saved.addresses = []
    const view = renderProfile()
    const typed = await view.findByLabelText('typed')
    fireEvent.change(typed, { target: { value: '350 Fifth' } })
    order.loading = true
    view.rerender(<AddressList isModal isProfile titleAs='h1' title='Saved places' reloading />)
    expect(view.getByLabelText('typed')).toBe(typed)
    expect(view.getByLabelText('typed')).toHaveValue('350 Fifth')
    expect(document.querySelector('[aria-busy="true"]')).toBeNull()
  })

  it('the list failed: its message and a way to try again', () => {
    saved.addresses = []
    saved.error = ['Server error']
    const { getByTestId, getByRole } = renderProfile()
    expect(getByTestId('not-found')).toHaveTextContent('Server error')
    fireEvent.click(getByRole('button', { name: 'Retry' }))
    expect(loadAddresses).toHaveBeenCalledTimes(1)
  })

  it('the picker and the checkout keep their compact list', async () => {
    const { findByRole, container } = renderWithProviders(<AddressList isModal />, { theme })
    await findByRole('radiogroup', { name: 'Saved addresses' })
    expect(container.querySelector('[data-doc-template]')).toBeNull()
  })
})
