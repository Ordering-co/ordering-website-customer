import React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { resetGoogleMapsFailed } from '~ui/hooks/useGoogleMapsFailed'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { injectedCss, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { AddressList } from '../index'
import { whenLoaded } from './loadableNow'

// "Map and list" (`map_list`) of the profile's saved addresses. The configuration is the real
// ConfigContext, the Google Maps hook and its failure detector are the real ones; the SDK that Google serves is a stand-in
// (jsdom draws no map): a Map, its Markers and their listeners.

// (setupTests mocks the contexts with a fixed tuple: here the configuration is the real context, which the test provides)
vi.mock('~components/contexts/ConfigContext', async (importOriginal) => await importOriginal())
vi.mock('@loadable/component', async () => ({ default: (await import('./loadableNow')).loadableNow }))
beforeAll(() => whenLoaded())

const handleSetDefault = vi.fn()
const handleDelete = vi.fn()
const saved = vi.hoisted(() => ({ addresses: null }))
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
      addressList={{ loading: false, error: null, addresses: saved.addresses }}
      handleDelete={handleDelete}
      setAddressList={vi.fn()}
      handleSetDefault={handleSetDefault}
      loadAddresses={vi.fn()}
      isModal
      {...rest}
    />
  )
}))

const sdk = { markers: [], maps: [] }
const installGoogle = () => {
  class Marker {
    constructor (options) { this.options = options; this.icon = options.icon; this.z = 0; this.listeners = {}; this.removed = false; sdk.markers.push(this) }
    addListener (event, fn) { this.listeners[event] = fn }
    setIcon (icon) { this.icon = icon }
    setZIndex (z) { this.z = z }
    setMap (map) { if (!map) this.removed = true }
    setPosition (position) { this.position = position }
    setTitle (title) { this.title = title }
  }
  class MapStandIn {
    constructor (el, options) { this.el = el; this.options = options; this.panned = null; this.fitted = false; sdk.maps.push(this) }
    fitBounds () { this.fitted = true }
    setCenter () {}
    panTo (position) { this.panned = position }
  }
  class LatLngBounds { extend () {} }
  window.google = { maps: { Map: MapStandIn, Marker, LatLngBounds, SymbolPath: { CIRCLE: 'circle' }, event: { clearInstanceListeners: () => {} } } }
  globalThis.google = window.google
  const script = document.createElement('script')
  script.id = 'google-maps-sdk'
  document.body.appendChild(script)
}
const uninstallGoogle = () => {
  delete window.google
  delete globalThis.google
  document.getElementById('google-maps-sdk')?.remove()
  sdk.markers = []
  sdk.maps = []
}

const HOME = { id: 1, address: '123 Main St, Springfield, IL 62701, USA', tag: 'home', address_notes: 'Ring twice', location: { lat: 1, lng: 1 } }
const OFFICE = { id: 2, address: '9 Elm Rd, Springfield, IL 62702, USA', tag: 'office', default: true, location: { lat: 2, lng: 2 } }
const NOWHERE = { id: 3, address: '5 Pine Ct, Springfield, IL, USA', tag: 'other' }

const mapListTheme = (visibility = {}) => themeWithValues((values) => {
  values.components.address_list.base.template = 'map_list'
  Object.assign(values.visibility, visibility)
  return values
})
const renderProfile = ({ configs = { google_maps_api_key: { value: 'key' } }, theme = mapListTheme() } = {}) => renderWithProviders(
  <ConfigContext.Provider value={[{ configs, loading: false }, {}]}>
    <AddressList isModal isProfile titleAs='h1' title='Saved places' />
  </ConfigContext.Provider>,
  { theme }
)
const rowOf = (container, id) => container.querySelector(`[data-address-id="${id}"]`)
// the button of a row that selects it (not its "More")
const selectOf = (container, id) => rowOf(container, id).querySelector('[data-doc-control="address-select"]')
const pinOf = (title) => sdk.markers.find((marker) => marker.options.title === title)

beforeEach(() => {
  saved.addresses = [{ ...HOME }, { ...OFFICE }]
  order.loading = false
  handleSetDefault.mockClear()
  handleDelete.mockClear()
  resetGoogleMapsFailed()
  window.innerWidth = 1024
})
afterEach(uninstallGoogle)

describe('Map and list: the list', () => {
  it('is the design the theme chose, with the count, "Add address" and a row per address (the one in use marked)', async () => {
    installGoogle()
    const { container, findByText, getByRole } = renderProfile()
    expect(await findByText('2 saved addresses')).toBeInTheDocument()
    expect(container.querySelector('[data-doc-template="map_list"]')).not.toBeNull()
    expect(getByRole('button', { name: 'Add address' })).toHaveAttribute('data-slot', 'button')
    expect(rowOf(container, 2)).toHaveTextContent('Office')
    expect(rowOf(container, 2)).toHaveTextContent('Used for ordering')
    expect(rowOf(container, 1)).not.toHaveTextContent('Used for ordering')
    expect(rowOf(container, 1)).toHaveAttribute('data-doc-default', 'false')
  })

  it('a row selects itself; the selected one shows its notes and is the current one', async () => {
    installGoogle()
    const { container, findByText } = renderProfile()
    await findByText('2 saved addresses')
    // the default is selected from the start (it has no notes)
    expect(selectOf(container, 2)).toHaveAttribute('aria-current', 'true')
    expect(screen.queryByText('Ring twice')).toBeNull()
    fireEvent.click(selectOf(container, 1))
    expect(selectOf(container, 1)).toHaveAttribute('aria-current', 'true')
    expect(screen.getByText('Ring twice')).toBeInTheDocument()
  })

  it('"More" opens Edit, Use for ordering (not on the one in use) and Delete', async () => {
    installGoogle()
    const { container, findByText } = renderProfile()
    await findByText('2 saved addresses')
    fireEvent.click(within(rowOf(container, 2)).getByRole('button', { name: 'More: Office' }))
    let menu = await screen.findByRole('dialog', { name: 'Office' })
    expect(within(menu).getAllByRole('button').map((b) => b.textContent)).toEqual(['Edit', 'Delete'])
    fireEvent.keyDown(menu, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    fireEvent.click(within(rowOf(container, 1)).getByRole('button', { name: 'More: Home' }))
    menu = await screen.findByRole('dialog', { name: 'Home' })
    expect(within(menu).getAllByRole('button').map((b) => b.textContent)).toEqual(['Edit', 'Use for ordering', 'Delete'])
    fireEvent.click(within(menu).getByRole('button', { name: 'Use for ordering' }))
    expect(handleSetDefault).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }), undefined)
  })

  it('delete is confirmed in the row itself, naming the address, with no window', async () => {
    installGoogle()
    const { container, findByText } = renderProfile()
    await findByText('2 saved addresses')
    fireEvent.click(within(rowOf(container, 1)).getByRole('button', { name: 'More: Home' }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Home' })).getByRole('button', { name: 'Delete' }))
    const confirm = await screen.findByRole('group', { name: /Delete this address\?/ })
    expect(rowOf(container, 1)).toContainElement(confirm)
    expect(confirm).toHaveTextContent('Home')
    expect(confirm).toHaveTextContent('123 Main St')
    expect(confirm).toHaveTextContent('This can\'t be undone.')
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(handleDelete).not.toHaveBeenCalled()
    expect(screen.queryByRole('group', { name: /Delete this address\?/ })).toBeNull()

    fireEvent.click(within(rowOf(container, 1)).getByRole('button', { name: 'More: Home' }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Home' })).getByRole('button', { name: 'Delete' }))
    fireEvent.click(within(await screen.findByRole('group', { name: /Delete this address\?/ })).getByRole('button', { name: 'Delete' }))
    expect(handleDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }))
  })

  it('the one in use cannot be deleted before choosing another', async () => {
    installGoogle()
    const { container, findByText } = renderProfile()
    await findByText('2 saved addresses')
    fireEvent.click(within(rowOf(container, 2)).getByRole('button', { name: 'More: Office' }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Office' })).getByRole('button', { name: 'Delete' }))
    const confirm = await screen.findByRole('group', { name: /Delete this address\?/ })
    expect(confirm).toHaveTextContent('Choose another one before deleting it.')
    expect(within(confirm).queryByRole('button', { name: 'Delete' })).toBeNull()
    fireEvent.click(within(confirm).getByRole('button', { name: 'Choose another first' }))
    expect(screen.queryByRole('group', { name: /Delete this address\?/ })).toBeNull()
    expect(handleDelete).not.toHaveBeenCalled()
  })
  it('the only address, the one in use, cannot go: the row says to add another first, with "Add address" at hand', async () => {
    installGoogle()
    saved.addresses = [{ ...OFFICE }]
    const { container, findByText, getByTestId } = renderProfile()
    await findByText('1 saved address')
    fireEvent.click(within(rowOf(container, 2)).getByRole('button', { name: 'More: Office' }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Office' })).getByRole('button', { name: 'Delete' }))
    const confirm = await screen.findByRole('group', { name: /Delete this address\?/ })
    expect(confirm).toHaveTextContent('It\'s the address you order with. Add another one before deleting it.')
    expect(within(confirm).queryByRole('button', { name: 'Delete' })).toBeNull()
    fireEvent.click(within(confirm).getByRole('button', { name: 'Add address' }))
    expect(handleDelete).not.toHaveBeenCalled()
    expect(getByTestId('address-form')).toHaveAttribute('data-editing', 'false')
  })

  it('cancelling the confirmation gives the focus back to the row\'s menu', async () => {
    installGoogle()
    const { container, findByText } = renderProfile()
    await findByText('2 saved addresses')
    fireEvent.click(within(rowOf(container, 1)).getByRole('button', { name: 'More: Home' }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Home' })).getByRole('button', { name: 'Delete' }))
    fireEvent.click(within(await screen.findByRole('group', { name: /Delete this address\?/ })).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(document.activeElement).toBe(within(rowOf(container, 1)).getByRole('button', { name: 'More: Home' })))
  })

  it('after a confirmed delete the focus passes to the next row, else the one before, else "Add address"', async () => {
    installGoogle()
    saved.addresses = [{ ...HOME }, { ...OFFICE }, { ...NOWHERE }]
    const view = renderProfile()
    const { container, findByText } = view
    await findByText('3 saved addresses')
    const rerender = (extra) => view.rerender(
      <ConfigContext.Provider value={[{ configs: { google_maps_api_key: { value: 'key' } }, loading: false }, {}]}>
        <AddressList isModal isProfile titleAs='h1' title='Saved places' {...extra} />
      </ConfigContext.Provider>
    )
    const remove = async (id, name) => {
      fireEvent.click(within(rowOf(container, id)).getByRole('button', { name: `More: ${name}` }))
      fireEvent.click(within(await screen.findByRole('dialog', { name })).getByRole('button', { name: 'Delete' }))
      fireEvent.click(within(await screen.findByRole('group', { name: /Delete this address\?/ })).getByRole('button', { name: 'Delete' }))
    }
    // rows: Office (in use), Home, Other. Deleting Home: the list becomes Office, Other; focus goes to Other, the next one
    await remove(1, 'Home')
    saved.addresses = [{ ...OFFICE }, { ...NOWHERE }]
    rerender({ after: 1 })
    await waitFor(() => expect(document.activeElement).toBe(selectOf(container, 3)))
    // deleting the last row: the one before it
    await remove(3, 'Other')
    saved.addresses = [{ ...OFFICE }]
    rerender({ after: 2 })
    await waitFor(() => expect(document.activeElement).toBe(selectOf(container, 2)))
  })

  it('the first-address form stays mounted, with what was typed, while the order reloads', async () => {
    saved.addresses = []
    const view = renderProfile()
    const typed = await view.findByLabelText('typed')
    fireEvent.change(typed, { target: { value: '350 Fifth' } })
    order.loading = true
    view.rerender(
      <ConfigContext.Provider value={[{ configs: { google_maps_api_key: { value: 'key' } }, loading: false }, {}]}>
        <AddressList isModal isProfile titleAs='h1' title='Saved places' reloading />
      </ConfigContext.Provider>
    )
    expect(view.getByLabelText('typed')).toBe(typed)
    expect(view.getByLabelText('typed')).toHaveValue('350 Fifth')
  })

  it('"Back to list" points back with the mirrored chevron of the app, in a right-to-left theme too', async () => {
    saved.addresses = [{ ...HOME }, { ...OFFICE }]
    const rtl = { ...mapListTheme(), rtl: true }
    const { findByText, getByRole } = renderProfile({ theme: rtl })
    await findByText('2 saved addresses')
    fireEvent.click(getByRole('button', { name: 'Add address' }))
    const chevron = getByRole('button', { name: 'Back to list' }).querySelector('[data-chevron="navigate"]')
    expect(chevron).not.toBeNull()
    expect(chevron).toHaveAttribute('aria-hidden', 'true')
    // (an svg's className is not a string: read its class attribute)
    const classes = chevron.getAttribute('class').split(' ').filter(Boolean)
    const rules = injectedCss().split('}').filter((rule) => classes.some((name) => rule.includes(`.${name}`))).join('}')
    expect(rules).toContain('transform:scaleX(-1)')
  })
})

describe('Map and list: adding and editing in the column', () => {
  it('"Add address" replaces the list with the form in two steps, with a way back; no window opens', async () => {
    installGoogle()
    const { container, findByText, getByRole, getByTestId, queryByText } = renderProfile()
    await findByText('2 saved addresses')
    fireEvent.click(getByRole('button', { name: 'Add address' }))
    expect(getByTestId('address-form')).toHaveAttribute('data-stepped', 'true')
    expect(getByTestId('address-form')).toHaveAttribute('data-editing', 'false')
    expect(getByRole('heading', { level: 2, name: 'Add address' })).toBeInTheDocument()
    expect(queryByText('2 saved addresses')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    // the focus goes to the form's title; back to the list it returns to what opened it
    expect(document.activeElement).toBe(getByRole('heading', { level: 2, name: 'Add address' }))
    fireEvent.click(getByRole('button', { name: 'Back to list' }))
    expect(await findByText('2 saved addresses')).toBeInTheDocument()
    expect(document.activeElement).toBe(container.querySelector('[data-doc-control="address-add"]'))
  })

  it('"Edit" (from the row\'s menu) opens that address in the column, and back returns to its menu', async () => {
    installGoogle()
    const { container, findByText, getByRole, getByTestId } = renderProfile()
    await findByText('2 saved addresses')
    fireEvent.click(within(rowOf(container, 1)).getByRole('button', { name: 'More: Home' }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Home' })).getByRole('button', { name: 'Edit' }))
    expect(getByRole('heading', { level: 2, name: 'Edit address' })).toBeInTheDocument()
    expect(getByTestId('address-form')).toHaveAttribute('data-editing', 'true')
    fireEvent.click(getByRole('button', { name: 'Back to list' }))
    await findByText('2 saved addresses')
    expect(document.activeElement).toBe(within(rowOf(container, 1)).getByRole('button', { name: 'More: Home' }))
  })

  it('no address: the form itself, in two steps, asks for the first one, with no way back (there is no list)', async () => {
    saved.addresses = []
    const { findByTestId, getByRole, queryByRole } = renderProfile()
    expect(await findByTestId('address-form')).toHaveAttribute('data-stepped', 'true')
    expect(getByRole('heading', { level: 2, name: 'Where should we deliver your order?' })).toBeInTheDocument()
    expect(queryByRole('button', { name: 'Back to list' })).toBeNull()
  })
})

describe('Map and list: the map', () => {
  it('Google Maps is loaded for it: a pin for each address that has a place, the one in use lit', async () => {
    installGoogle()
    saved.addresses = [{ ...HOME }, { ...OFFICE }, { ...NOWHERE }]
    const { container, findByText } = renderProfile()
    await findByText('3 saved addresses')
    await waitFor(() => expect(sdk.markers).toHaveLength(2))
    expect(container.querySelector('[data-doc-control="address-map"]')).toHaveAttribute('aria-label', 'Map of your saved addresses')
    expect(sdk.maps).toHaveLength(1)
    expect(sdk.maps[0].fitted).toBe(true)
    // the default (Office) is selected: its pin is the lit one
    const home = pinOf('Home')
    const office = pinOf('Office')
    expect(home.icon.scale).toBeLessThan(office.icon.scale)
    expect(office.z).toBeGreaterThan(home.z)
  })

  it('the row under the pointer or the focus lights its pin; leaving it puts the pin back', async () => {
    installGoogle()
    const { container, findByText } = renderProfile()
    await findByText('2 saved addresses')
    await waitFor(() => expect(sdk.markers).toHaveLength(2))
    const home = pinOf('Home')
    const rest = home.icon.scale
    fireEvent.mouseEnter(rowOf(container, 1))
    await waitFor(() => expect(home.icon.scale).toBeGreaterThan(rest))
    fireEvent.mouseLeave(rowOf(container, 1))
    await waitFor(() => expect(home.icon.scale).toBe(rest))
    fireEvent.focus(selectOf(container, 1))
    await waitFor(() => expect(home.icon.scale).toBeGreaterThan(rest))
  })

  it('pressing a pin selects and focuses its row; its pointer hover lights the row', async () => {
    installGoogle()
    const { container, findByText } = renderProfile()
    await findByText('2 saved addresses')
    await waitFor(() => expect(sdk.markers).toHaveLength(2))
    const home = pinOf('Home')
    const rest = home.icon.scale
    const rowAtRest = rowOf(container, 1).className
    act(() => home.listeners.mouseover())
    await waitFor(() => expect(home.icon.scale).toBeGreaterThan(rest))
    // its row is lit too
    expect(rowOf(container, 1).className).not.toBe(rowAtRest)
    act(() => home.listeners.click())
    const select = selectOf(container, 1)
    await waitFor(() => expect(select).toHaveAttribute('aria-current', 'true'))
    expect(document.activeElement).toBe(select)
    await waitFor(() => expect(sdk.maps[0].panned).toEqual({ lat: 1, lng: 1 }))
  })

  it('a deleted address takes its pin with it', async () => {
    installGoogle()
    const view = renderProfile()
    await view.findByText('2 saved addresses')
    await waitFor(() => expect(sdk.markers).toHaveLength(2))
    saved.addresses = [{ ...OFFICE }]
    view.rerender(
      <ConfigContext.Provider value={[{ configs: { google_maps_api_key: { value: 'key' } }, loading: false }, {}]}>
        {/* (another prop: the list is memoized) */}
        <AddressList isModal isProfile titleAs='h1' title='Saved places' after='delete' />
      </ConfigContext.Provider>
    )
    await waitFor(() => expect(sdk.markers.filter((marker) => marker.removed)).toHaveLength(1))
    expect(pinOf('Home').removed).toBe(true)
    expect(pinOf('Office').removed).toBe(false)
  })

  it('without the site\'s Google Maps key it is the list alone: no map, no Google script', async () => {
    const { container, findByText } = renderProfile({ configs: {} })
    expect(await findByText('2 saved addresses')).toBeInTheDocument()
    expect(container.querySelector('[data-doc-control="address-map"]')).toBeNull()
    expect(document.getElementById('google-maps-sdk')).toBeNull()
    // and it still works: choosing, the menu
    expect(within(rowOf(container, 1)).getByRole('button', { name: 'More: Home' })).toBeInTheDocument()
  })

  it('the list alone too where the site uses another map provider, the theme hides the map, or no address has a place', async () => {
    installGoogle()
    const alternative = renderProfile({ configs: { google_maps_api_key: { value: 'key' }, use_alternative_to_google_maps: { value: '1' } } })
    await alternative.findByText('2 saved addresses')
    expect(alternative.container.querySelector('[data-doc-control="address-map"]')).toBeNull()
    alternative.unmount()

    const hidden = renderProfile({ theme: mapListTheme({ 'address.map': false }) })
    await hidden.findByText('2 saved addresses')
    expect(hidden.container.querySelector('[data-doc-control="address-map"]')).toBeNull()
    hidden.unmount()

    saved.addresses = [{ ...NOWHERE, default: true }]
    const nowhere = renderProfile()
    await nowhere.findByText('1 saved address')
    expect(nowhere.container.querySelector('[data-doc-control="address-map"]')).toBeNull()
    expect(sdk.markers).toHaveLength(0)
  })
})

describe('the design a theme asks for', () => {
  it('a theme that chose nothing, or a value unknown to the code, is the refined list: no map, no Google script', async () => {
    const { container, findByRole } = renderWithProviders(
      <ConfigContext.Provider value={[{ configs: { google_maps_api_key: { value: 'key' } }, loading: false }, {}]}>
        <AddressList isModal isProfile titleAs='h1' title='Saved places' />
      </ConfigContext.Provider>,
      { theme: themeWithValues() }
    )
    await findByRole('radiogroup')
    expect(container.querySelector('[data-doc-template="classic"]')).not.toBeNull()
    expect(container.querySelector('[data-doc-control="address-map"]')).toBeNull()
    expect(document.getElementById('google-maps-sdk')).toBeNull()
  })
})
