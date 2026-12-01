import React from 'react'
import { renderToString } from 'react-dom/server'
import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ServerStyleSheet, ThemeProvider as StyledProvider, useTheme } from 'styled-components'
import { buildAppTheme } from '~/utils/appTheme'
import { themeColor } from '~/utils/themeColors'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { ThemeCssVariables } from '../ThemeCssVariables'
import { themeCssVariables } from '../variables'

const theme = buildAppTheme(null, null)

const globalCss = (element) => {
  const sheet = new ServerStyleSheet()
  renderToString(sheet.collectStyles(element))
  const css = sheet.getStyleTags()
  sheet.seal()
  return css
}

const darkBlock = (css) => css.match(/\[data-appearance='dark'\]\{([^}]*)\}/)?.[1]

describe('ThemeCssVariables: the dark mode', () => {
  it('writes every --ot-color-* of the dark theme under [data-appearance=\'dark\'], after :root', () => {
    const css = globalCss(<StyledProvider theme={theme}><ThemeCssVariables /></StyledProvider>)
    const block = darkBlock(css)
    const colors = Object.entries(themeCssVariables(theme.dark)).filter(([name]) => name.startsWith('--ot-color-'))
    expect(colors.length).toBeGreaterThan(30)
    colors.forEach(([name, value]) => expect(block).toContain(`${name}:${value};`))
    expect(css.indexOf(':root')).toBeLessThan(css.indexOf('[data-appearance'))
  })

  it('writes no dark block for a theme without a dark mode', () => {
    const forced = buildAppTheme(null, { version: 2, values: { components: { theme: { base: { appearance: 'light' } } } } })
    expect(darkBlock(globalCss(<StyledProvider theme={forced}><ThemeCssVariables /></StyledProvider>))).toBeUndefined()
  })
})

describe('ThemeProvider and <html data-appearance>', () => {
  afterEach(() => document.documentElement.removeAttribute('data-appearance'))

  const Probe = () => <span data-testid='color'>{themeColor(useTheme(), 'background')}</span>

  it('gives the dark theme while the attribute says dark, and the light one again without it', async () => {
    const view = render(<ThemeProvider theme={theme}><Probe /></ThemeProvider>)
    const painted = () => view.getByTestId('color').textContent
    expect(painted()).toBe(themeColor(theme, 'background'))
    await act(async () => { document.documentElement.setAttribute('data-appearance', 'dark') })
    expect(painted()).toBe(themeColor(theme.dark, 'background'))
    await act(async () => { document.documentElement.removeAttribute('data-appearance') })
    expect(painted()).toBe(themeColor(theme, 'background'))
  })
})
