import React, { act } from 'react'
import { renderToString } from 'react-dom/server'
import { hydrateRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useChosenStore } from '../franchiseChip'
import { saveChosenStore } from '~/utils/franchiseStore'

const Probe = ({ franchise }) => {
  const store = useChosenStore(franchise)
  return <span data-store>{store ? store.name : 'none'}</span>
}

describe('useChosenStore', () => {
  afterEach(() => {
    window.localStorage.clear()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('hydrates a server-painted page without a mismatch, then shows the remembered store', async () => {
    const html = renderToString(<Probe franchise='9001' />)
    expect(html).toContain('none')
    saveChosenStore('9001', { id: 7, slug: 'warren', name: 'Warren' }, 2)

    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const recoverable = vi.fn()
    await act(async () => { hydrateRoot(container, <Probe franchise='9001' />, { onRecoverableError: recoverable }) })

    expect(recoverable).not.toHaveBeenCalled()
    expect(errors.mock.calls.filter(([message]) => /hydrat/i.test(String(message)))).toEqual([])
    expect(container.querySelector('[data-store]').textContent).toBe('Warren')
  })

  it('follows a store chosen later in the same tab', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const { createRoot } = await import('react-dom/client')
    const root = createRoot(container)
    await act(async () => { root.render(<Probe franchise='9001' />) })
    expect(container.textContent).toBe('none')
    await act(async () => { saveChosenStore('9001', { id: 8, slug: 'troy', name: 'Troy' }, 1) })
    expect(container.textContent).toBe('Troy')
    await act(async () => { root.unmount() })
  })
})
