import { expect } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'

// The search fields of the site open a screen of their own (SearchScreen, implementation notes). A test that draws the real screen
// mocks `@loadable/component` with AddressList/__tests__/loadableNow and waits for `whenLoaded()` in a `beforeAll`.

/** Taps the field (`opener`, the read-only field) and resolves with the screen's search box. */
export const openSearchScreen = async (opener) => {
  fireEvent.click(opener)
  return screen.findByRole('searchbox')
}

/** Opens the screen from `opener`, types `value`, presses Enter and resolves once the screen has closed. */
export const searchOnScreen = async (opener, value) => {
  const input = await openSearchScreen(opener)
  fireEvent.change(input, { target: { value } })
  fireEvent.submit(input.closest('form'))
  await waitFor(() => expect(screen.queryByRole('searchbox')).not.toBeInTheDocument())
}
