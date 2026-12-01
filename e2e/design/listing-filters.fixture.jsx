import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { AutoScroll } from '~ui/src/components/AutoScroll'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Filters, FiltersInner } from '~ui/src/components/BusinessListingSearch/styles'

// implementation notes M1: the filter row of the listing (the real Filters, FiltersInner, AutoScroll and Chip, as
// BusinessListingSearch composes them) with its default filters, in a page of the listing's width.
const LABELS = ['Price', 'Delivery fee', 'Max delivery time', 'Max distance']

window.mountFilters = ({ themeId, rtl = false }) => {
  const theme = { ...THEMES.find(({ id }) => id === themeId).theme, rtl }
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  const root = document.body.appendChild(document.createElement('main'))
  createRoot(root).render(
    <ThemeProvider theme={theme}>
        <Filters fullWidth>
          <FiltersInner>
            <AutoScroll scrollId='businessSearchFilters-main' gap={8}>
              {LABELS.map((label) => <Chip key={label} data-testid={label} onClick={() => {}}>{label}</Chip>)}
            </AutoScroll>
          </FiltersInner>
        </Filters>
        <input data-testid='search' aria-label='Search' />
    </ThemeProvider>
  )
}
