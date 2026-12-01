import React from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// setupTests mocks the hook for every test: this one is about the real one
vi.unmock('~ui/hooks/useWindowSize')
const { useWindowSize } = await vi.importActual('../useWindowSize')

// the size is there from the first render. A state that began empty painted the phone's layout for a frame on
// a wide window, and the page shifted when the columns appeared.

const original = { width: window.innerWidth, height: window.innerHeight }
const resize = (width, height) => {
  window.innerWidth = width
  window.innerHeight = height
  act(() => { window.dispatchEvent(new Event('resize')) })
}
afterEach(() => resize(original.width, original.height))

const Probe = ({ seen }) => {
  const size = useWindowSize()
  seen.push(size)
  return null
}

describe('useWindowSize', () => {
  it('has the window\'s size in its first render', () => {
    window.innerWidth = 1440
    window.innerHeight = 900
    const seen = []
    render(<Probe seen={seen} />)
    expect(seen[0]).toEqual({ width: 1440, height: 900 })
  })

  it('follows the window when it is resized', () => {
    const seen = []
    render(<Probe seen={seen} />)
    resize(390, 844)
    expect(seen.at(-1)).toEqual({ width: 390, height: 844 })
  })
})
