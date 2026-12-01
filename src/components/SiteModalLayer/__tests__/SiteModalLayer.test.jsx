import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { MemoryRouter, useHistory } from 'react-router-dom'
import { MOBILE_WEB_MAX_WIDTH } from '../../../utils/themeBreakpoint.mjs'

// implementation notes
const renders = vi.hoisted(() => ({ count: 0 }))
const consent = vi.hoisted(() => ({ value: { isConsentEnabled: false, isConsentResolved: true, consentStatus: 'accepted' } }))
vi.mock('../../../contexts/CookieConsentContext', () => ({ useCookieConsent: () => consent.value }))
vi.mock('../../../config', () => ({ default: {} }))
// the window is E2's (SiteModal): a stand-in that shows the contract the layer drives
vi.mock('@loadable/component', () => ({
  default: () => ({ slot, modal, open, onClose, onAction }) => (renders.count++, (
    <div data-testid='modal' data-slot={slot} data-open={String(open)}>
      {modal.title}
      <button type='button' onClick={() => onClose('close_button')}>close</button>
      <button type='button' onClick={() => onAction({ kind: 'cta' })}>cta</button>
      <button type='button' onClick={() => onAction({ kind: 'copy_code' })}>copy</button>
    </div>
  ))
}))

const { SiteModalLayer } = await import('..')

const BASE = {
  enabled: true,
  name: '',
  template: 'announcement',
  variant: 'a',
  image: '',
  eyebrow: '',
  title: 'Catering',
  text: '',
  cta_label: 'Order',
  cta_target: 'url',
  cta_url: '/promotions',
  code: '',
  trigger: 'on_enter',
  delay_seconds: 5,
  scroll_percent: 50,
  page_home: true,
  page_store: true,
  page_other: true,
  devices: 'all',
  only_without_app: false,
  frequency: 'visitor',
  starts_on: '',
  ends_on: ''
}
const OFF = { ...BASE, enabled: false, template: 'none' }
const theme = (m1 = {}, extra = {}) => ({ values: { site: { mode: 'marketplace', experience: 'ordering_only', tracking_only: false, smart_banner: { apple_id: '', android_id: '' }, modals: { m1: { ...BASE, ...m1 }, m2: OFF, m3: OFF, ...extra } } } })

let navigate
const Nav = () => { navigate = useHistory().push; return null }
const tree = (t, path = '/') => <MemoryRouter initialEntries={[path]}><Nav /><SiteModalLayer theme={t} /></MemoryRouter>
const mount = (t, path) => render(tree(t, path))

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  consent.value = { isConsentEnabled: false, isConsentResolved: true, consentStatus: 'accepted' }
  window.dataLayer = []
  window.matchMedia = window.matchMedia || ((query) => ({ matches: false, media: query, addEventListener () {}, removeEventListener () {} }))
})
afterEach(() => {
  vi.useRealTimers()
  delete window.dataLayer
  document.body.innerHTML = ''
})

const events = () => window.dataLayer.map((e) => e.event)

describe('SiteModalLayer', () => {
  it('opens on arrival, reports the view and does not come back once closed', () => {
    const { unmount } = mount(theme())
    expect(screen.getByTestId('modal').dataset.open).toBe('true')
    expect(events()).toEqual(['modal_view'])
    act(() => screen.getByText('close').click())
    expect(screen.getByTestId('modal').dataset.open).toBe('false')
    expect(window.dataLayer.at(-1)).toMatchObject({ event: 'modal_close', modal_id: 'm1', modal_reason: 'close_button' })
    unmount()
    mount(theme())
    expect(screen.queryByTestId('modal')).toBe(null)
  })

  it('counts the button as seen, reports the click and closes the window', () => {
    mount(theme())
    act(() => screen.getByText('cta').click())
    expect(window.dataLayer.at(-1)).toMatchObject({ event: 'modal_click', modal_action: 'cta' })
    expect(events()).toEqual(['modal_view', 'modal_click'])
    expect(screen.getByTestId('modal').dataset.open).toBe('false')
    expect(localStorage.length).toBe(1)
  })

  it('copying the code is a click that keeps the window open', () => {
    mount(theme())
    act(() => screen.getByText('copy').click())
    expect(window.dataLayer.at(-1)).toMatchObject({ event: 'modal_click', modal_action: 'copy_code' })
    expect(screen.getByTestId('modal').dataset.open).toBe('true')
  })

  it('opens nothing for a site with the slot off', () => {
    mount(theme({ enabled: false }))
    expect(screen.queryByTestId('modal')).toBe(null)
  })

  it('never opens in the checkout, and closes when the customer goes there', () => {
    const { unmount } = mount(theme(), '/checkout/abc')
    expect(screen.queryByTestId('modal')).toBe(null)
    unmount()
    mount(theme())
    expect(screen.getByTestId('modal')).toBeTruthy()
    const before = renders.count
    act(() => navigate('/Checkout'))
    expect(screen.queryByTestId('modal')).toBe(null)
    // not even one more frame of the window: the layer returned null in the render of the new path
    expect(renders.count).toBe(before)
  })

  it('waits for the cookie notice and for another open dialog', () => {
    vi.useFakeTimers()
    consent.value = { isConsentEnabled: true, isConsentResolved: true, consentStatus: 'unknown' }
    const t = theme()
    const view = mount(t)
    expect(screen.queryByTestId('modal')).toBe(null)
    consent.value = { isConsentEnabled: true, isConsentResolved: true, consentStatus: 'accepted' }
    view.rerender(tree(t))
    const dialog = document.createElement('div')
    // Base UI's Dialog/Sheet carry role="dialog" without aria-modal
    dialog.setAttribute('role', 'dialog')
    document.body.appendChild(dialog)
    act(() => { vi.advanceTimersByTime(1500) })
    expect(screen.queryByTestId('modal')).toBe(null)
    dialog.remove()
    act(() => { vi.advanceTimersByTime(1500) })
    expect(screen.getByTestId('modal').dataset.open).toBe('true')
  })

  it('waits its delay', () => {
    vi.useFakeTimers()
    mount(theme({ trigger: 'delay', delay_seconds: 3 }))
    act(() => { vi.advanceTimersByTime(2900) })
    expect(screen.queryByTestId('modal')).toBe(null)
    act(() => { vi.advanceTimersByTime(200) })
    expect(screen.getByTestId('modal').dataset.open).toBe('true')
  })

  it('opens exit intent only when the mouse leaves through the top, and not on a phone', () => {
    mount(theme({ trigger: 'exit_intent' }))
    expect(screen.queryByTestId('modal')).toBe(null)
    act(() => { document.dispatchEvent(new MouseEvent('mouseout', { clientY: 200 })) })
    expect(screen.queryByTestId('modal')).toBe(null)
    act(() => { document.dispatchEvent(new MouseEvent('mouseout', { clientY: -1 })) })
    expect(screen.getByTestId('modal').dataset.open).toBe('true')
  })

  it('does not arm exit intent on a phone', () => {
    const width = window.innerWidth
    window.innerWidth = MOBILE_WEB_MAX_WIDTH - 1
    mount(theme({ trigger: 'exit_intent' }))
    act(() => { document.dispatchEvent(new MouseEvent('mouseout', { clientY: -1 })) })
    expect(screen.queryByTestId('modal')).toBe(null)
    window.innerWidth = width
  })

  it('opens after the scroll depth', () => {
    const el = document.documentElement
    Object.defineProperty(el, 'scrollHeight', { configurable: true, value: 2000 })
    Object.defineProperty(el, 'clientHeight', { configurable: true, value: 1000 })
    mount(theme({ trigger: 'scroll', scroll_percent: 50 }))
    el.scrollTop = 200
    act(() => { window.dispatchEvent(new Event('scroll')) })
    expect(screen.queryByTestId('modal')).toBe(null)
    el.scrollTop = 600
    act(() => { window.dispatchEvent(new Event('scroll')) })
    expect(screen.getByTestId('modal').dataset.open).toBe('true')
    delete el.scrollHeight
    delete el.clientHeight
  })

  it('opens the dev slot at once with ?site_modal, ignoring its trigger and frequency, and never in the checkout', () => {
    window.history.pushState({}, '', '/?site_modal=m1')
    const seenTheme = theme({ trigger: 'delay', delay_seconds: 60 })
    const { unmount } = mount(seenTheme)
    expect(screen.getByTestId('modal').dataset.open).toBe('true')
    act(() => screen.getByText('close').click())
    expect(localStorage.length).toBe(0)
    unmount()
    mount(seenTheme, '/checkout')
    expect(screen.queryByTestId('modal')).toBe(null)
    window.history.pushState({}, '', '/')
  })
})
