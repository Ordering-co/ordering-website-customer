import React from 'react'
import { describe, expect, it } from 'vitest'
import { cssFor, renderWith, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { LogoWrapper } from '../styles'

// the logo keeps no fixed px.
describe('HomeHero: fluid sizes', () => {
  it('the logo box has no width of its own: it follows the image up to the hero', () => {
    const { container } = renderWith(themeWithValues(), <LogoWrapper />)
    const css = cssFor(container.firstChild)
    expect(css).not.toMatch(/150px/)
    expect(css).toMatch(/width:\s*auto/)
  })
})
