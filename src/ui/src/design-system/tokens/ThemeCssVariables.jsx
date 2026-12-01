import React from 'react'
import { createGlobalStyle } from 'styled-components'
import { themeCssVariables } from './variables'
import { ALIASES, aliasVar } from './aliases.mjs'

// The dashboard's names (`--ds-*`) on :root too, for styled-components: each
// points to its runtime variable, so it follows the theme like the catalog.
const ALIAS_DECLARATIONS = Object.entries(ALIASES).map(([name, ot]) => `${aliasVar(name)}:var(${ot});`).join('')

const declarations = (theme) => `${Object.entries(themeCssVariables(theme)).map(([name, value]) => `${name}:${value};`).join('')}${ALIAS_DECLARATIONS}`

// The whole catalog on :root (not on a wrapper: a portal under <body> sees it),
// from the theme it is given (else the one styled-components gives), so a theme
// swap repaints; and the catalog of its dark mode under
// `[data-appearance='dark']`, which wins by coming after. Give it the theme of
// no mode in particular: the one that has `dark`. Mount it next to the
// ThemeProvider.
const Variables = createGlobalStyle`
  :root { ${({ theme }) => declarations(theme)} }
  ${({ theme }) => theme.dark ? `[data-appearance='dark'] { ${declarations(theme.dark)} }` : ''}
`

export const ThemeCssVariables = ({ theme }) => <Variables theme={theme} />
