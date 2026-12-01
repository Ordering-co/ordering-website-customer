import React from 'react'
import { describe, expect, it, vi, beforeEach, beforeAll, afterAll } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { renderWithClassicAuth as renderWithProviders } from '~ui/src/components/__tests__/helpers/authClassicTheme'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { componentVars } from '~ui/src/design-system/lib/componentVars'
import { HomeHero } from '../index'

// the hero's "See stores" and the account's Login (phone) are the design
// system's Button, each with the options of its slot (home_hero.slots.search / login).

const order = vi.hoisted(() => ({ location: null }))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ auth: false, loading: false, user: {} }, { login: vi.fn() }]
}))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{ options: { address: order.location ? { address: '1 Main', location: order.location } : {} }, loading: false, carts: {} }, { refreshOrderOptions: vi.fn() }]
}))
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: 400, height: 800 }) }))
vi.mock('~ui/src/components/Overlay/overlays', () => ({
  DialogOverlay: ({ open, children, onRemove: authModal }) => (open ? <div data-testid={authModal ? 'auth-modal' : 'modal'}>{children}</div> : null)
}))
vi.mock('~ui/src/components/AddressSheet/LazyAddressSheet', () => ({
  LazyAddressSheet: ({ open }) => (open ? <div data-testid='address-sheet' /> : null)
}))
vi.mock('~ui/src/components/LoginForm', () => ({ LoginForm: () => <div data-testid='login-form' /> }))
vi.mock('~ui/src/components/SignUpForm', () => ({ SignUpForm: () => <div data-testid='signup-form' /> }))
vi.mock('~ui/src/components/ForgotPasswordForm', () => ({ ForgotPasswordForm: () => null }))

// a phone (the account buttons show below 576px; themeVisible reads the window)
const realInnerWidth = window.innerWidth
const setInnerWidth = (value) => Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value })
beforeAll(() => setInnerWidth(400))
afterAll(() => setInnerWidth(realInnerWidth))
beforeEach(() => { order.location = null })

const varOf = (el, name) => el.style.getPropertyValue(name)
const LOOK = ['--ui-button-height', '--ui-button-padding-x', '--ui-button-background', '--ui-button-color', '--ui-button-border']
const expectLook = (button, theme, options) => {
  const vars = componentVars(theme, 'button', options)
  LOOK.forEach((name) => expect(varOf(button, name)).toBe(vars[name] ?? ''))
}
const searchOf = (view) => view.container.querySelector('[data-doc-control="website-find-businesses"]')

describe('HomeHero: See stores and Login are the base Button', () => {
  it('by default: See stores primary solid lg, Login primary solid md', () => {
    const theme = themeWithValues()
    const view = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme })
    const search = searchOf(view)
    expect(search).toHaveAttribute('data-slot', 'button')
    expect(search).toHaveAttribute('name', 'find-business')
    expect(search).toHaveTextContent('See stores')
    const slot = (name) => theme.values.components.home_hero.slots[name] ?? {}
    expectLook(search, theme, { size: slot('search').size ?? 'lg', color: slot('search').color ?? 'primary', appearance: slot('search').appearance ?? 'solid' })
    const login = view.getByRole('button', { name: 'Log in' })
    expect(login).toHaveAttribute('data-slot', 'button')
    expectLook(login, theme, { size: slot('login').size ?? 'md', color: slot('login').color ?? 'primary', appearance: slot('login').appearance ?? 'solid' })
    // the sign-up is reached from the login's dialog, not a button of the row
    expect(view.queryByRole('button', { name: 'Sign up' })).toBeNull()
  })

  it('the slots follow the theme: another size and color for the search, another appearance for the login', () => {
    const theme = themeWithValues((values) => {
      values.components.home_hero.slots.search = { ...values.components.home_hero.slots.search, size: 'sm', color: 'secondary', appearance: 'outline' }
      values.components.home_hero.slots.login = { ...values.components.home_hero.slots.login, color: 'secondary', appearance: 'tonal' }
      return values
    })
    const view = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme })
    expectLook(searchOf(view), theme, { size: 'sm', color: 'secondary', appearance: 'outline' })
    expectLook(view.getByRole('button', { name: 'Log in' }), theme, { size: 'md', color: 'secondary', appearance: 'tonal' })
  })

  it('See stores asks for an address first (the sheet); Login opens its form', () => {
    const onFindBusiness = vi.fn()
    const view = renderWithProviders(<HomeHero onFindBusiness={onFindBusiness} />, { theme: themeWithValues() })
    fireEvent.click(searchOf(view))
    expect(view.getByTestId('address-sheet')).toBeInTheDocument()
    expect(onFindBusiness).not.toHaveBeenCalled()
    fireEvent.click(view.getByRole('button', { name: 'Log in' }))
    expect(view.getByTestId('login-form')).toBeInTheDocument()
    view.unmount()

    order.location = { lat: 1, lng: 2 }
    const located = renderWithProviders(<HomeHero onFindBusiness={onFindBusiness} />, { theme: themeWithValues() })
    fireEvent.click(searchOf(located))
    expect(onFindBusiness).toHaveBeenCalledTimes(1)
    expect(located.queryByTestId('address-sheet')).toBeNull()
  })
})
