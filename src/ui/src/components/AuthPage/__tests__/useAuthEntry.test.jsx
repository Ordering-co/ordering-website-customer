import React from 'react'
import { describe, expect, it } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { ThemeProvider } from 'styled-components'
import { defaultTheme } from '../../../../../__tests__/helpers/testUtils'
import { useAuthEntry } from '../authAccess'

// react-router-dom 5 exports its context only in its CommonJS build: the entry must reach the router through
// the public hooks, or `vite build` fails ("__RouterContext" is not exported)
describe('useAuthEntry', () => {
  const withRouter = (initial) => ({ children }) => (
    <ThemeProvider theme={defaultTheme}><MemoryRouter initialEntries={[initial]}>{children}</MemoryRouter></ThemeProvider>
  )

  it('goes to the access page with where the customer was, query and hash included', () => {
    const { result } = renderHook(() => ({ entry: useAuthEntry(), location: useLocation() }), { wrapper: withRouter('/store/dono?product=2#top') })
    expect(result.current.entry.usesPage).toBe(true)
    let opened
    act(() => { opened = result.current.entry.openAuth('signup') })
    expect(opened).toBe(true)
    const { pathname, search } = result.current.location
    expect(pathname).toBe('/acceso')
    expect(new URLSearchParams(search).get('paso')).toBe('registro')
    expect(new URLSearchParams(search).get('volver')).toBe('/store/dono?product=2#top')
  })

  it('outside a router it still answers (it would use window.location)', () => {
    const { result } = renderHook(() => useAuthEntry(), { wrapper: ({ children }) => <ThemeProvider theme={defaultTheme}>{children}</ThemeProvider> })
    expect(result.current.usesPage).toBe(true)
    expect(typeof result.current.openAuth).toBe('function')
  })
})
