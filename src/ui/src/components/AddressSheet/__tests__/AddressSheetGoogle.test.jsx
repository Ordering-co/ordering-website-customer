import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor } from '../../../styles/__tests__/themeTestUtils'
import AddressSheet from '../index'

// With Google's autocomplete the input is mounted by the SDK after the sheet opens, so the layer's `initialFocus` finds
// nothing. The sheet asks for the focus again until the field is there; on a phone its body is taller so Google's
// list of suggestions (drawn in the page, under the field) is not cut at the bottom of the screen.
const env = vi.hoisted(() => ({ width: 390 }))

vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: env.width }) }))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: { google_maps_api_key: { value: 'key' } } }]
}))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ auth: false }, { login: vi.fn(), refreshUserInfo: vi.fn() }]
}))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{ options: { type: 1, address: {} }, loading: false, carts: {} }, { changeAddress: vi.fn() }]
}))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [{ setAccessToken () { return this } }] }))
vi.mock('~components/components/GpsButton', () => ({ GpsButton: () => null }))
// the SDK's input appears a moment after the sheet, as Google's script does
vi.mock('~components/components/GoogleAutocompleteInput', async () => {
  const { useEffect, useState, createElement } = await import('react')
  return {
    AutocompleteInput: ({ childRef, placeholder }) => {
      const [ready, setReady] = useState(false)
      useEffect(() => { const timer = setTimeout(() => setReady(true), 120); return () => clearTimeout(timer) }, [])
      return ready ? createElement('input', { 'data-testid': 'google-input', placeholder, ref: (node) => childRef && childRef(node) }) : null
    }
  }
})

describe('AddressSheet with Google\'s autocomplete', () => {
  it('focuses the field once it is there', async () => {
    const view = renderWithProviders(<AddressSheet open onClose={vi.fn()} onSelected={vi.fn()} />)
    await waitFor(() => expect(view.getByTestId('google-input')).toBeInTheDocument(), { timeout: 2000 })
    await waitFor(() => expect(document.activeElement).toBe(view.getByTestId('google-input')), { timeout: 2000 })
  })

  it('on a phone the body is taller, so the field stays in the upper half; on a wide screen it is not', async () => {
    const phone = renderWithProviders(<AddressSheet open onClose={vi.fn()} onSelected={vi.fn()} />)
    const body = () => document.querySelector('[data-doc-section="address-sheet"]')
    await waitFor(() => expect(body()).not.toBeNull())
    expect(cssFor(body()).replace(/\s+/g, '')).toMatch(/min-block-size:60dvh/)
    phone.unmount()
    env.width = 1440
    renderWithProviders(<AddressSheet open onClose={vi.fn()} onSelected={vi.fn()} />)
    await waitFor(() => expect(body()).not.toBeNull())
    expect(cssFor(body()).replace(/\s+/g, '')).not.toMatch(/min-block-size:60dvh/)
    env.width = 390
  })
})
