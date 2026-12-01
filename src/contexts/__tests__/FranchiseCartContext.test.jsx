import React, { useEffect } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FranchiseCartGate, FranchiseCartProvider, useFranchiseCart } from '../FranchiseCartContext'

vi.unmock('@loadable/component')

const controller = vi.hoisted(() => ({ mounted: vi.fn() }))
vi.mock('~ui/src/components/StoreSelector/FranchiseCartProvider', () => ({
  FranchiseCartProvider: ({ onValue }) => {
    controller.mounted()
    useEffect(() => { onValue({ menu: { mode: 'brand' }, checkoutBlocked: false }) })
    return <p>controller</p>
  }
}))

const Mode = () => <p>mode {useFranchiseCart().menu.mode}</p>
describe('FranchiseCartProvider (the always-mounted one)', () => {
  it('stays inert, and never downloads the controller, when the site is not menu_first', () => {
    controller.mounted.mockClear()
    render(<FranchiseCartProvider enabled={false}><Mode /><FranchiseCartGate>open</FranchiseCartGate></FranchiseCartProvider>)
    expect(screen.getByText('mode store_first')).toBeTruthy()
    expect(screen.getByText('open')).toBeTruthy()
    expect(controller.mounted).not.toHaveBeenCalled()
  })

  it('holds a checkout while the controller loads, then gives the controller\'s value', async () => {
    render(<FranchiseCartProvider enabled><Mode /><FranchiseCartGate>open</FranchiseCartGate></FranchiseCartProvider>)
    expect(screen.queryByText('open')).toBeNull()
    expect(await screen.findByText('mode brand')).toBeTruthy()
    expect(screen.getByText('open')).toBeTruthy()
  })

  it('keeps the app mounted when the setting resolves after the first render', async () => {
    const mounted = vi.fn()
    const Probe = () => { useEffect(() => { mounted() }, []); return <p>child</p> }
    const { rerender } = render(<FranchiseCartProvider enabled={false}><Probe /></FranchiseCartProvider>)
    rerender(<FranchiseCartProvider enabled><Probe /></FranchiseCartProvider>)
    await screen.findByText('controller')
    expect(mounted).toHaveBeenCalledTimes(1)
  })
})
