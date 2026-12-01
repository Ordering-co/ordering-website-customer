import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { Wallets } from '../index'

vi.mock('../../../components/HelmetTags', () => ({
  HelmetTags: ({ page }) => <div data-testid='helmet-tags' data-page={page} />
}))
vi.mock('~ui/src/components/Wallets', () => ({
  Wallets: (props) => <div data-testid='wallets-ui' data-props={Object.keys(props).join(',')} />
}))

describe('Wallets page', () => {
  it('is the wallet and its page title tags, whatever ?wallet= says (the design reads it itself)', () => {
    const { getByTestId } = renderWithProviders(<Wallets refresh />, {
      initialEntries: ['/wallets?wallet=gift_card'],
      routePath: '/wallets'
    })

    expect(getByTestId('helmet-tags')).toHaveAttribute('data-page', 'wallets')
    expect(getByTestId('wallets-ui')).toHaveAttribute('data-props', 'refresh')
  })
})
