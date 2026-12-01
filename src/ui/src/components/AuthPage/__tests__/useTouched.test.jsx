import { describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useTouched } from '../useAccessForm'

const fire = (type) => window.dispatchEvent(new Event(type))

// the error of a field that was left for a link or a button waits for the release of the pointer, or the page
// moves under the pointer and the click is lost (Playwright: e2e/design/access-page.spec.js)
describe('useTouched', () => {
  it('shows the error of a field right away when the customer leaves it with the keyboard', () => {
    const { result } = renderHook(() => useTouched())
    act(() => result.current.touch('email'))
    expect(result.current.show('email')).toBe(true)
  })

  it('holds it while a pointer is down and shows it once the pointer is released', async () => {
    const { result } = renderHook(() => useTouched())
    act(() => fire('pointerdown'))
    act(() => result.current.touch('email'))
    expect(result.current.show('email')).toBe(false)
    act(() => fire('pointerup'))
    await act(() => new Promise((resolve) => setTimeout(resolve, 5)))
    expect(result.current.show('email')).toBe(true)
  })
})
