import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { cssFor, renderWith, themeWithValues } from '../../../styles/__tests__/themeTestUtils'

// setupTests.js mocks these styles globally: the real CSS here.
const { AccessPanel } = await vi.importActual('~ui/src/components/ResetPassword/partsStyles')

// A pill theme (radius "full") would turn the panel into an oval its fields stick out of: only the pill is cut to the panel's
// padding, any other radius (xxl, 30px) is the theme's.
describe('ResetPassword — the radius of the access panel', () => {
  const panelCss = (radius) => cssFor(renderWith(themeWithValues((values) => {
    values.tokens.border_style.radius = radius
    return values
  }), <AccessPanel />).container.firstChild).replace(/\s+/g, '')

  it('cuts the pill to the space xl (24px)', () => {
    expect(panelCss('full')).toContain('border-radius:min(9999px,24px);')
  })

  it('leaves xxl as the theme has it', () => {
    const css = panelCss('xxl')
    expect(css).toContain('border-radius:30px;')
    expect(css).not.toContain('min(9999px')
  })
})
