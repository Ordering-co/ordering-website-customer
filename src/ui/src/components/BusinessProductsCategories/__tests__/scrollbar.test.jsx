import React from 'react'
import { describe, expect, it } from 'vitest'
import { injectedCss, renderWith, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { CategoriesScrollport } from '../styles'

// the categories' bar scrolls sideways only and shows no
// scrollbar at any width. The theme's global `::-webkit-scrollbar` rule starts
// at 578 px, so below it (the narrow phone, where the bug shows) the bar has to
// hide its own. jsdom computes no layout: the rules are read from the stylesheet.

const portRules = () => {
  const { getByTestId, unmount } = renderWith(themeWithValues(), <CategoriesScrollport data-testid='port' />)
  const cls = [...getByTestId('port').classList].find((c) => injectedCss().includes(`.${c}{`))
  unmount()
  return injectedCss().split('}').filter((rule) => rule.includes(`.${cls}`)).join('}') + '}'
}

describe('categories bar: no scrollbar and no vertical scroll', () => {
  it('hides the scrollbar for Firefox and WebKit outside any min-width media query', () => {
    const css = portRules()
    expect(css).toMatch(/\.[\w-]+\{[^}]*scrollbar-width:none;/)
    expect(css).toMatch(/\.[\w-]+::-webkit-scrollbar\{display:none;/)
    expect(css).not.toMatch(/@media \(min-width/)
  })

  it('scrolls sideways only: overflow-y is hidden next to overflow-x: auto', () => {
    const css = portRules()
    expect(css).toMatch(/overflow-x:auto;/)
    expect(css).toMatch(/overflow-y:hidden;/)
  })
})
