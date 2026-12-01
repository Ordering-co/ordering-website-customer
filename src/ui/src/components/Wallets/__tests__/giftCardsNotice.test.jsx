import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { GIFT_CARDS_NOTICE_KEY, GiftCardsNotice } from '../parts/GiftCardsNotice'

// "Gift cards are now in your wallet": shown until it is closed, and then it does not come back on this browser.

afterEach(() => {
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('the transition notice of the gift cards', () => {
  it('is a region with its message; closing it remembers it and a later visit does not show it', () => {
    const view = renderWithProviders(<GiftCardsNotice />)
    expect(screen.getByRole('region', { name: 'Gift cards are now in your wallet' })).toBeInTheDocument()
    expect(screen.getByText('Redeem one, give one and send the ones you bought, all on this page.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByRole('region')).toBeNull()
    expect(window.localStorage.getItem(GIFT_CARDS_NOTICE_KEY)).toBe('1')
    view.unmount()

    renderWithProviders(<GiftCardsNotice />)
    expect(screen.queryByRole('region')).toBeNull()
  })

  it('a browser that blocks its storage still closes it for the visit and never breaks the page', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    renderWithProviders(<GiftCardsNotice />)
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByRole('region')).toBeNull()
  })
})
