import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, act } from '@testing-library/react'

const providerProps = vi.fn()

vi.mock('~components/contexts/OrderingContext', () => ({
  OrderingProvider: (props) => {
    providerProps(props)
    return <div data-testid='provider'>{props.children}</div>
  }
}))

// Real consent provider: the banner state is what drives the prop
const settingsMock = vi.hoisted(() => ({ cookie_consent_enabled: true }))
vi.mock('../../../config', () => ({ default: settingsMock }))

// eslint-disable-next-line import/first
import { ConsentOrderingProvider } from '../index'
// eslint-disable-next-line import/first
import { useResolvedFranchiseOrderMode } from '../../../contexts/FranchiseCartContext'
// eslint-disable-next-line import/first
import { SUPPORTED_ORDER_TYPES } from '../../../utils/orderTypes'
// eslint-disable-next-line import/first
import { ENTRY_WRITE_TIMEOUT_MS } from '../../../utils/singleStore'
// eslint-disable-next-line import/first
import { CookieConsentProvider, useCookieConsent } from '../../../contexts/CookieConsentContext'

let consent
const Probe = () => {
  consent = useCookieConsent()
  return null
}

const setup = (props = {}) => render(
  <CookieConsentProvider>
    <Probe />
    <ConsentOrderingProvider {...props}>
      <span>child</span>
    </ConsentOrderingProvider>
  </CookieConsentProvider>
)

const lastProps = () => providerProps.mock.calls.at(-1)[0]

describe('ConsentOrderingProvider', () => {
  beforeEach(() => window.localStorage.clear())

  it('holds referral until the site knows whether the banner applies', () => {
    settingsMock.cookie_consent_enabled = false
    setup()
    expect(lastProps().referralEnabled).toBe(false)
    act(() => consent.setIsConsentEnabled(false))
    expect(lastProps().referralEnabled).toBe(true)
  })

  it('disables referral until the visitor accepts, then enables it', () => {
    settingsMock.cookie_consent_enabled = false
    setup()
    act(() => consent.setIsConsentEnabled(true))
    expect(lastProps().referralEnabled).toBe(false)
    act(() => consent.acceptConsent())
    expect(lastProps().referralEnabled).toBe(true)
  })

  it('disables referral when the visitor opts out', () => {
    settingsMock.cookie_consent_enabled = true
    setup()
    act(() => consent.setIsConsentEnabled(true))
    act(() => consent.acceptConsent())
    expect(lastProps().referralEnabled).toBe(true)
    act(() => consent.optOutConsent())
    expect(lastProps().referralEnabled).toBe(false)
  })

  it('the worker does not fix pickup, and guests wait for their delivery address', () => {
    settingsMock.cookie_consent_enabled = false
    setup()
    expect(lastProps().franchiseMenuFirst).toBe(false)
    expect(lastProps().disableWorkerPickup).toBe(true)
    expect(lastProps().waitForGuestDeliveryAddress).toBe(true)
  })

  it('tells the order provider what the web supports and bounds its write ', () => {
    settingsMock.cookie_consent_enabled = false
    setup()
    expect(lastProps().supportedOrderTypes).toBe(SUPPORTED_ORDER_TYPES)
    expect(lastProps().supportedOrderTypes).not.toContain(6)
    expect(lastProps().ignoreStaleTypeResponses).toBe(true)
    expect(lastProps().orderOptionsWriteTimeout).toBe(ENTRY_WRITE_TIMEOUT_MS)
  })

  it('propagates the boot setting and only switches the order provider on resolved site settings', () => {
    const Site = ({ value, resolved }) => {
      useResolvedFranchiseOrderMode(value, resolved)
      return <span>checkout</span>
    }
    const tree = (value, resolved) => (
      <CookieConsentProvider>
        <ConsentOrderingProvider initialFranchiseMenuFirst>
          <Site value={value} resolved={resolved} />
        </ConsentOrderingProvider>
      </CookieConsentProvider>
    )
    const view = render(tree(false, false))
    expect(lastProps().franchiseMenuFirst).toBe(true)
    const checkout = screen.getByText('checkout')
    view.rerender(tree(false, true))
    expect(lastProps().franchiseMenuFirst).toBe(false)
    view.rerender(tree(true, true))
    expect(lastProps().franchiseMenuFirst).toBe(true)
    expect(screen.getByText('checkout')).toBe(checkout)
  })

  it('forwards the injected props and the children', () => {
    settingsMock.cookie_consent_enabled = false
    const settings = { project: 'demo' }
    const Alert = () => null
    const initialOptimizationLoad = { a: 1 }
    setup({ settings, Alert, initialOptimizationLoad })
    expect(lastProps()).toMatchObject({ settings, Alert, initialOptimizationLoad })
    expect(screen.getByTestId('provider')).toHaveTextContent('child')
  })
})
