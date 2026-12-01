import React from 'react'
import { describe, expect, it } from 'vitest'
import { cssFor, renderWith, themeWithValues } from '~ui/src/styles/__tests__/themeTestUtils'
import { BusinessLogo } from '../styles'

// the logo box (the offer's image) is the 3xs media level
const css = (el) => cssFor(el).replace(/\s+/g, '')

describe('Promotions: media', () => {
  it('the logo box is the 3xs level at every width, with the store\'s own value', () => {
    const theme = themeWithValues((values) => {
      values.components.media = { base: { '3xs': 77 } }
      return values
    })
    const out = css(renderWith(theme, <BusinessLogo data-testid='l' />).getByTestId('l'))
    expect(out).toContain('width:77px;height:77px;')
    expect(out).toContain('min-height:77px;')
  })
})
