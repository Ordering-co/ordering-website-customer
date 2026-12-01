import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, renderWith, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { Row } from '../layouts/listStyles'
import { Face } from '../layouts/walletStyles'
import { IframeWrapper } from '../styles'
import { SavedCards } from '../index'

vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
const confirm = vi.hoisted(() => ({ props: null }))
vi.mock('~ui/src/components/Confirm', () => ({
  Confirm: (props) => { confirm.props = props; return null }
}))
vi.mock('../useSavedCardsGateway', async (importOriginal) => ({
  ...(await importOriginal()),
  useSavedCardsGateway: () => ({ status: 'unavailable', gateway: null, paymethodId: null, isAvailable: false, loading: false })
}))

describe('/profile/cards with the theme', () => {
  it('a saved card of the list is a card of components.card with its inner space', () => {
    const theme = themeWithValues((values) => {
      values.components.card.base.padding = 18
      return values
    })
    const el = renderWith(theme, <Row data-testid='card' />).getByTestId('card')
    expect(el).toHaveStyle({ padding: '18px' })
  })

  it('a card of the wallet takes its surface, border and radius from the theme; the default one the primary color', () => {
    const theme = themeWithValues((values) => {
      values.tokens.color.primary = '#123456'
      values.tokens.color.on_primary = '#fefefe'
      values.tokens.color.surface_alt = '#abcdef'
      return values
    })
    const plain = cssFor(renderWith(theme, <Face data-testid='face' />).getByTestId('face')).replace(/\s+/g, '')
    expect(plain).toContain('background:#abcdef')
    expect(plain).toMatch(/\[data-default='true'\]\{background:#123456;border-color:#123456;color:#fefefe;\}/)
    expect(plain).toMatch(/aspect-ratio:8\/5/)
  })

  it('the card form keeps 8.5 times the xl size, wrapper and iframe (not 480px)', () => {
    const theme = themeWithValues((values) => {
      values.tokens.size.xl = 60
      return values
    })
    const css = cssFor(renderWith(theme, <IframeWrapper data-testid='frame' />).getByTestId('frame')).replace(/\s+/g, '')
    expect(css.match(/min-height:calc\(8\.5\*60px\)/g)).toHaveLength(2)
    expect(css).not.toMatch(/480px/)
  })

  it('the page is the box of the account pages and keeps its title', () => {
    const { getByRole } = renderWithProviders(<SavedCards />, { theme: themeWithValues() })
    expect(getByRole('heading', { level: 1, name: 'My cards' })).toBeInTheDocument()
    expect(confirm.props).toBeNull()
  })
})
