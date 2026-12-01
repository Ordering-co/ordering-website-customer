import React from 'react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, fireEvent, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { setAppearancePreference } from '~/utils/appearance'
import { AppearanceToggle } from '../index'

// jsdom has no PointerEvent, which Base UI builds to click its hidden input
if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

// The real boot script of index.html: it saves the choice and applies the mode
const BOOT = new DOMParser().parseFromString(readFileSync(resolve(process.cwd(), 'index.html'), 'utf8'), 'text/html').getElementById('appearance-boot').textContent
const KEY = 'ordering-appearance'
const html = document.documentElement

const themeWith = (appearance) => themeWithValues((values) => ({
  ...values,
  components: { ...values.components, theme: { base: { appearance } } }
}))

const states = (radios) => radios.map((radio) => radio.getAttribute('aria-checked'))

describe('AppearanceToggle', () => {
  beforeEach(() => {
    window.localStorage.removeItem(KEY)
    window.matchMedia = () => ({ matches: false, addEventListener: () => {} })
    window.eval(BOOT) // eslint-disable-line no-eval
  })

  afterEach(() => {
    delete window.__APPEARANCE__
    window.localStorage.removeItem(KEY)
    html.removeAttribute('data-appearance')
    html.removeAttribute('style')
  })

  it('three named radios in a named group; without a saved choice, system is checked', () => {
    const { getByRole, getAllByRole } = renderWithProviders(<AppearanceToggle />)
    expect(getByRole('radiogroup', { name: 'Appearance' })).toBeInTheDocument()
    expect(getAllByRole('radio').map((radio) => radio.textContent)).toEqual(['System', 'Light', 'Dark'])
    expect(states(getAllByRole('radio'))).toEqual(['true', 'false', 'false'])
  })

  it.each(['light', 'dark'])('is not in the DOM on a theme forced to %s', (appearance) => {
    const { container, queryByRole } = renderWithProviders(<AppearanceToggle />, { theme: themeWith(appearance) })
    expect(queryByRole('radiogroup')).toBeNull()
    expect(container.innerHTML).toBe('')
  })

  it('is there on the dark version of a theme with both', () => {
    const { getByRole } = renderWithProviders(<AppearanceToggle />, { theme: themeWith('both').dark })
    expect(getByRole('radiogroup')).toBeInTheDocument()
  })

  it('a choice applies at once and is saved; system forgets it', async () => {
    const { getByRole, getAllByRole } = renderWithProviders(<AppearanceToggle />)

    fireEvent.click(getByRole('radio', { name: 'Dark' }))
    expect(html.getAttribute('data-appearance')).toBe('dark')
    expect(window.localStorage.getItem(KEY)).toBe('dark')
    await waitFor(() => expect(states(getAllByRole('radio'))).toEqual(['false', 'false', 'true']))

    // from system to light on a light system the mode stays: the choice still moves
    fireEvent.click(getByRole('radio', { name: 'System' }))
    expect(window.localStorage.getItem(KEY)).toBeNull()
    await waitFor(() => expect(states(getAllByRole('radio'))).toEqual(['true', 'false', 'false']))
    fireEvent.click(getByRole('radio', { name: 'Light' }))
    expect(html.getAttribute('data-appearance')).toBe('light')
    await waitFor(() => expect(states(getAllByRole('radio'))).toEqual(['false', 'true', 'false']))
  })

  it('starts on the saved choice, and two toggles stay together', async () => {
    window.localStorage.setItem(KEY, 'dark')
    const { getAllByRole } = renderWithProviders(<><AppearanceToggle /><AppearanceToggle /></>)
    expect(states(getAllByRole('radio'))).toEqual(['false', 'false', 'true', 'false', 'false', 'true'])
    await act(async () => { setAppearancePreference('light') })
    expect(states(getAllByRole('radio'))).toEqual(['false', 'true', 'false', 'false', 'true', 'false'])
    // a choice made elsewhere moves each bar's tab stop too: Tab lands on the checked one
    expect(getAllByRole('radio').map((radio) => radio.tabIndex)).toEqual([-1, 0, -1, -1, 0, -1])
  })

  // underline and plain bars are transparent: on a footer of its own color the chosen one would not read
  it.each(['underline', 'plain'])('keeps the pill bar when the theme\'s tabs are %s', (variant) => {
    const theme = themeWithValues((values) => ({
      ...values,
      components: { ...values.components, tabs: { ...values.components.tabs, base: { ...values.components.tabs?.base, variant } } }
    }))
    const { getByRole } = renderWithProviders(<AppearanceToggle />, { theme })
    expect(getByRole('radiogroup').getAttribute('data-variant')).toBe('pill')
  })

  it('the arrows move the focus and choose; one radio is in the tab order', async () => {
    const { getByRole, getAllByRole } = renderWithProviders(<AppearanceToggle />)
    expect(getAllByRole('radio').map((radio) => radio.tabIndex)).toEqual([0, -1, -1])
    const system = getByRole('radio', { name: 'System' })
    act(() => system.focus())
    fireEvent.keyDown(system, { key: 'ArrowRight' })
    await waitFor(() => expect(document.activeElement).toBe(getByRole('radio', { name: 'Light' })))
    await waitFor(() => expect(window.localStorage.getItem(KEY)).toBe('light'))
    expect(getAllByRole('radio').map((radio) => radio.tabIndex)).toEqual([-1, 0, -1])
  })
})
