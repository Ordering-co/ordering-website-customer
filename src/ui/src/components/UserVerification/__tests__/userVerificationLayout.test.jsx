import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { cssFor, renderWith, themeWithValues } from '../../../styles/__tests__/themeTestUtils'

// setupTests.js mocks these styles globally: the real CSS here.
const { Container, WrapperText, Destination } = await vi.importActual('~ui/src/components/UserVerification/styles')
const { Column } = await vi.importActual('~ui/src/components/UserVerification/layouts/classicStyles')
const { Shell, Row } = await vi.importActual('~ui/src/components/UserVerification/layouts/checklistStyles')

// /verify with the theme: the space of components.field between the rows, the page title's space (components.section_header,
// page variant) under the title block, a column that never passes the width of a form and the room under the header.

describe('UserVerification — its layout', () => {
  it('the rows of the classic column are the gap of components.field apart, in a column of a form\'s width', () => {
    const theme = themeWithValues((values) => { values.components.field.base.gap = 14; return values })
    const { container } = renderWith(theme, <Column />)
    const css = cssFor(container.firstChild)
    expect(css).toContain('gap:14px;')
    expect(css).toContain('width:min(100%,52ch);')
  })

  it('the title block keeps the page title\'s space (section_header.variants.page.margin_bottom) to the form, less its gap', () => {
    const theme = themeWithValues((values) => {
      values.components.section_header.variants.page = { ...values.components.section_header.variants.page, margin_bottom: 30 }
      values.components.field.base.gap = 12
      return values
    })
    const { container } = renderWith(theme, <WrapperText><h1>Verify your email</h1></WrapperText>)
    expect(cssFor(container.firstChild)).toContain('margin-bottom:max(0px,calc(30px - 12px));')
  })

  it('the page fills the room under the header (no 100vh under it), with the side space of the page', () => {
    const theme = themeWithValues(values => {
      values.components.header.base.height = 80
      return values
    })
    const { container } = renderWith(theme, <Container />)
    const css = cssFor(container.firstChild)
    expect(css).toContain('min-height:calc(100dvh - var(--header-height,80px));')
    expect(css).toMatch(/padding:32px 16px;/)
  })

  it('the destination breaks a long email instead of overflowing, and never sets a fixed width', () => {
    const { container } = renderWith(themeWithValues(), <Destination />)
    const css = cssFor(container.firstChild).replace(/\s+/g, '')
    expect(css).toContain('overflow-wrap:anywhere')
    expect(css).not.toMatch(/[^-]width:\d+px/)
  })

  it('a pill card (radius full) is cut to the space that keeps its text in, any other radius is the theme\'s', () => {
    const rounded = (radius) => cssFor(renderWith(themeWithValues((values) => { values.components.card.base.radius = radius; return values }), <Row />).container.firstChild).replace(/\s+/g, '')
    expect(rounded(9999)).toContain('border-radius:min(9999px,24px);')
    // an xxl (30px) card is not cut to 24px
    expect(rounded(30)).not.toContain('min(')
    expect(rounded(30)).toContain('border-radius:30px;')
  })

  it('the checklist is one column on a phone and context beside the list from 769px; each row is a card', () => {
    const theme = themeWithValues()
    const shell = renderWith(theme, <Shell />)
    const css = cssFor(shell.container.firstChild).replace(/\s+/g, '')
    expect(css).toContain('grid-template-columns:minmax(0,1fr);')
    expect(css).toMatch(/@media\(width>=769px\)\{[^}]*grid-template-columns:minmax\(0,2fr\)minmax\(0,3fr\)/)
    const row = renderWith(theme, <Row />)
    const rowCss = cssFor(row.container.firstChild)
    expect(rowCss).toContain('grid-template-columns:auto minmax(0,1fr);')
    expect(rowCss).toMatch(/border-radius:/)
  })
})
