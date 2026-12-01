import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'

vi.unmock('~ui/src/components/Confirm')
// the dialog chunk is gone (a stale reference after a deploy): importing it rejects
vi.mock('../ConfirmDialog', () => { throw new Error('Failed to fetch dynamically imported module') })

describe('Confirm with a dead chunk ', () => {
  const originalLocation = window.location

  afterEach(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation })
    window.sessionStorage.clear()
  })

  it('reloads the page once instead of throwing while rendering', async () => {
    const reload = vi.fn()
    Object.defineProperty(window, 'location', { configurable: true, value: { ...originalLocation, reload } })
    const { Confirm } = await import('../index')
    const { container } = renderWithProviders(<Confirm open content='Proceed?' onAccept={vi.fn()} onClose={vi.fn()} />)
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
    expect(container).toBeEmptyDOMElement()
  })
})
