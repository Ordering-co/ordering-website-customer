import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { SiteModal } from '../SiteModal'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'

// The announcement modals of the website : the six templates, as a Dialog on a desktop and a Sheet on a phone.
const screenSize = vi.hoisted(() => ({ width: 1280 }))
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: screenSize.width, height: 800 }) }))

const links = { ios: 'https://apps.apple.com/app/id123456789', android: 'https://play.google.com/store/apps/details?id=co.test.app' }
const base = { enabled: true, name: '', image: 'https://cdn.test/photo.jpg', eyebrow: 'Catering', title: 'A title', text: 'First line\nSecond line', cta_label: 'Go', cta_target: 'url', cta_url: '/store/pizza', code: '' }
const CASES = {
  '1A': { template: 'app', variant: 'a', cta_target: 'app_store', cta_label: 'Open the App' },
  '1B': { template: 'app', variant: 'b', cta_target: 'app_store', cta_label: '' },
  '2A': { template: 'offer', variant: 'a' },
  '2B': { template: 'offer', variant: 'b', code: 'PARTY10' },
  '3A': { template: 'announcement', variant: 'a' },
  '3B': { template: 'announcement', variant: 'b', text: 'Thu, Nov 26 · Close at 4 pm\nFri, Nov 27 · Regular hours' }
}
const EXIT = { app: 'Keep ordering on the web', offer: 'No thanks', announcement: 'Not now' }

const show = (key, extra = {}, props = {}, theme) => {
  const onClose = vi.fn()
  const onAction = vi.fn()
  const modal = { ...base, ...CASES[key], ...extra }
  const view = renderWithProviders(<SiteModal slot='m1' modal={modal} open onClose={onClose} onAction={onAction} appLinks={links} {...props} />, theme && { theme })
  return { ...view, modal, onClose, onAction }
}
const dialog = () => screen.findByRole('dialog')

beforeEach(() => { screenSize.width = 1280 })
afterEach(() => { vi.restoreAllMocks() })

describe('SiteModal: the six templates', () => {
  it.each(Object.keys(CASES))('%s is a dialog named by its title, with its exit and a way to close it', async (key) => {
    const { modal } = show(key)
    const box = await dialog()
    expect(box).toHaveAccessibleName('A title')
    expect(within(box).getByRole('button', { name: 'Close' })).toBeInTheDocument()
    expect(within(box).getByRole('button', { name: EXIT[modal.template] })).toBeInTheDocument()
  })

  it.each(Object.keys(CASES))('%s without a picture still draws its text and actions', async (key) => {
    show(key, { image: '' })
    const box = await dialog()
    // the QR is a picture of the code, not of the shop: only the shop's own (decorative) one goes
    expect(box.querySelector('img[alt=""]')).toBeNull()
    expect(within(box).getByRole('heading', { name: 'A title' })).toBeInTheDocument()
    expect(within(box).getByRole('button', { name: EXIT[CASES[key].template] })).toBeInTheDocument()
  })

  it('a phone gets a Sheet with a chevron to close; a desktop a Dialog', async () => {
    const { unmount } = show('2A')
    expect((await dialog()).getAttribute('data-slot')).toBe('dialog-content')
    unmount()
    screenSize.width = 390
    show('2A')
    expect((await dialog()).getAttribute('data-slot')).toBe('sheet-content')
  })

  it('draws nothing for a template that is not one', () => {
    const { container } = show('2A', { template: 'none' })
    expect(container).toBeEmptyDOMElement()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('SiteModal: closing', () => {
  it('moves the focus in and closes with Escape', async () => {
    const { onClose } = show('2A')
    const box = await dialog()
    await waitFor(() => expect(box.contains(document.activeElement)).toBe(true))
    fireEvent.keyDown(document.activeElement, { key: 'Escape' })
    await waitFor(() => expect(onClose).toHaveBeenCalledWith('escape'))
  })

  it.each([['a desktop', 1280], ['a phone', 390]])('Tab goes round inside the modal in both directions on %s, without waiting for Base UI\'s guards', async (_name, width) => {
    screenSize.width = width
    show('2A')
    const box = await dialog()
    await waitFor(() => expect(box.contains(document.activeElement)).toBe(true))
    const controls = [...box.querySelectorAll('a[href], button')]
    expect(controls.length).toBeGreaterThan(2)
    const first = controls[0]
    const last = controls[controls.length - 1]
    last.focus()
    fireEvent.keyDown(last, { key: 'Tab' })
    expect(document.activeElement).toBe(first)
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)
    // from the container where the focus begins, Shift+Tab also goes to the last control
    box.querySelector('[tabindex="-1"]').focus()
    fireEvent.keyDown(document.activeElement, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)
  })

  it('says why it closes: the button, the exit link and a press outside', async () => {
    const { onClose } = show('3A')
    const box = await dialog()
    fireEvent.click(within(box).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(onClose).toHaveBeenLastCalledWith('close_button'))
    fireEvent.click(within(box).getByRole('button', { name: 'Not now' }))
    expect(onClose).toHaveBeenLastCalledWith('dismiss_link')
    const overlay = document.querySelector('[data-slot=dialog-overlay]')
    fireEvent.pointerDown(overlay)
    fireEvent.click(overlay)
    await waitFor(() => expect(onClose).toHaveBeenLastCalledWith('outside'))
  })
})

describe('SiteModal: the offer code', () => {
  it('copies the code, says so to assistive technology and tells the caller', async () => {
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const { onAction } = show('2B')
    const box = await dialog()
    expect(within(box).getByText('PARTY10')).toBeInTheDocument()
    fireEvent.click(within(box).getByRole('button', { name: 'Copy code' }))
    expect(onAction).toHaveBeenCalledWith({ kind: 'copy_code' })
    await waitFor(() => expect(within(box).getByRole('status')).toHaveTextContent('Copied'))
    expect(writeText).toHaveBeenCalledWith('PARTY10')
    expect(within(box).getByRole('button', { name: 'Copied' })).toBeInTheDocument()
  })

  it('has no code box when the slot has no code, and 2A never shows one', async () => {
    const { unmount } = show('2B', { code: '' })
    expect(within(await dialog()).queryByRole('button', { name: 'Copy code' })).toBeNull()
    unmount()
    show('2A', { code: 'PARTY10' })
    expect(within(await dialog()).queryByText('PARTY10')).toBeNull()
  })
})

describe('SiteModal: the app', () => {
  it('a desktop shows the QR and both stores', async () => {
    const { onAction } = show('1A')
    const box = await dialog()
    expect(within(box).getByRole('img', { name: 'QR code to download the app' })).toBeInTheDocument()
    const apple = within(box).getByRole('link', { name: 'Download on the App Store' })
    expect(apple).toHaveAttribute('href', links.ios)
    expect(within(box).getByRole('link', { name: 'Get it on Google Play' })).toHaveAttribute('href', links.android)
    fireEvent.click(apple)
    expect(onAction).toHaveBeenCalledWith({ kind: 'app_store' })
  })

  it('a phone gets one button to its store and no QR', async () => {
    screenSize.width = 390
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile')
    const { onAction } = show('1A')
    const box = await dialog()
    expect(within(box).queryByRole('img', { name: 'QR code to download the app' })).toBeNull()
    const open = within(box).getAllByRole('link')
    expect(open).toHaveLength(1)
    expect(open[0]).toHaveAttribute('href', links.android)
    fireEvent.click(open[0])
    expect(onAction).toHaveBeenCalledWith({ kind: 'google_play' })
  })

  it('a phone of another kind takes the store the site has', async () => {
    screenSize.width = 390
    show('1B', {}, { appLinks: { android: links.android } })
    expect(within(await dialog()).getByRole('link')).toHaveAttribute('href', links.android)
  })

  it('the buttons of a store the site has no id for are not drawn, and with neither there is no action', async () => {
    const { unmount } = show('1B', {}, { appLinks: { ios: links.ios } })
    const box = await dialog()
    expect(within(box).getAllByRole('link')).toHaveLength(1)
    unmount()
    show('1B', {}, { appLinks: {} })
    expect(within(await dialog()).queryAllByRole('link')).toHaveLength(0)
  })
})

describe('SiteModal: the call to action', () => {
  it('goes to a page of the site with the router, and counts the click', async () => {
    const { onAction } = show('3A', { cta_url: '/store/pizza' })
    const link = within(await dialog()).getByRole('link', { name: 'Go' })
    expect(link).toHaveAttribute('href', '/store/pizza')
    expect(link).not.toHaveAttribute('target')
    fireEvent.click(link)
    expect(onAction).toHaveBeenCalledWith({ kind: 'cta' })
  })

  it('an address of another site opens in a new tab without giving it the opener', async () => {
    show('3A', { cta_url: 'https://example.com/menu' })
    const link = within(await dialog()).getByRole('link', { name: 'Go' })
    expect(link).toHaveAttribute('href', 'https://example.com/menu')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link.getAttribute('rel')).toContain('noopener')
  })

  it('"promotions" goes to /promotions, with a label of its own when the slot has none', async () => {
    show('3A', { cta_target: 'promotions', cta_label: '' })
    expect(within(await dialog()).getByRole('link', { name: 'See promotions' })).toHaveAttribute('href', '/promotions')
  })

  it.each([['an empty address', ''], ['a script', 'javascript:alert(1)'], ['a protocol-relative address', '//evil.example'], ['a relative word', 'menu']])('%s is no destination: no button', async (_name, ctaUrl) => {
    show('2A', { cta_url: ctaUrl })
    const box = await dialog()
    expect(within(box).queryAllByRole('link')).toHaveLength(0)
    expect(within(box).getByRole('button', { name: 'No thanks' })).toBeInTheDocument()
  })

  it('an app modal left on the default target is still the app\'s', async () => {
    show('1A', { cta_target: 'url', cta_url: '' })
    expect(within(await dialog()).getByRole('link', { name: 'Download on the App Store' })).toBeInTheDocument()
  })
})

describe('SiteModal: the text of 3B and 1B', () => {
  it('3B turns each "day · hours" line into a row', async () => {
    show('3B')
    const rows = within(await dialog()).getAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveTextContent('Thu, Nov 26')
    expect(rows[0]).toHaveTextContent('Close at 4 pm')
  })

  it('1B turns each line into an advantage', async () => {
    show('1B', { text: 'One\nTwo\n\nThree' })
    expect(within(await dialog()).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['One', 'Two', 'Three'])
  })

  it('1B puts the site\'s logo in its panel, alone when the slot has no picture, and 2A never does', async () => {
    const withLogo = themeWithValues((values) => {
      values.images = { ...values.images, logotype: 'https://cdn.test/logo.png', logotype_inverse: 'https://cdn.test/logo-inverse.png' }
      return values
    })
    const { unmount } = show('1B', {}, {}, withLogo)
    const logo = (box) => [...box.querySelectorAll('img[alt=""]')].filter((img) => /logo/.test(img.getAttribute('src')))
    expect(logo(await dialog())).toHaveLength(1)
    unmount()
    const bare = show('1B', { image: '' }, {}, withLogo)
    expect(logo(await dialog())).toHaveLength(1)
    bare.unmount()
    show('2A', {}, {}, withLogo)
    expect(logo(await dialog())).toHaveLength(0)
  })

  it('a title that is missing leaves the dialog a name of its own', async () => {
    show('3A', { title: '', eyebrow: '' })
    expect(await dialog()).toHaveAccessibleName('Notice')
  })
})
