import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { Checkout } from '../index'

// /checkout/<uuid> without that cart in memory asks the API for it. A request that gets no answer
// ends (30 s) in an error with Retry; the skeleton is not the only thing the page can show for good.

vi.mock('~ui/src/components/NotFoundSource', () => ({
  NotFoundSource: ({ content, btnTitle, onClickButton }) => (
    <div data-testid='not-found'>
      {content}
      {btnTitle && <button type='button' onClick={onClickButton}>{btnTitle}</button>}
    </div>
  )
}))
vi.mock('~ui/src/components/CartContent', () => ({ CartContent: () => null }))
vi.mock('~ui/src/components/UpsellingPage', () => ({ UpsellingPage: () => null }))
vi.mock('~ui/src/components/Confirm', () => ({ Alert: () => null }))
vi.mock('~ui/src/components/Checkout/CheckoutSkeleton', () => ({ CheckoutSkeleton: () => <div data-testid='checkout-skeleton' /> }))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{ loading: false, carts: {} }, { confirmCart: vi.fn() }]
}))
vi.mock('~components/components/Checkout', () => ({
  Checkout: ({ cartState }) => <div data-testid='checkout-controller'>{cartState.cart?.uuid}</div>
}))

describe('the checkout leaves its skeleton when the cart request gets no answer ', () => {
  const realFetch = global.fetch
  afterEach(() => {
    global.fetch = realFetch
    vi.restoreAllMocks()
  })

  const hungFetch = () => {
    const calls = []
    global.fetch = vi.fn((url, { signal }) => new Promise((resolve, reject) => {
      calls.push({ url, signal, resolve })
      signal.addEventListener('abort', () => reject(signal.reason))
    }))
    return calls
  }

  it('the request has a bound, the skeleton shows meanwhile, and after it an error with Retry replaces it', async () => {
    window.localStorage.removeItem('user-customer')
    const timeout = new AbortController()
    const bound = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal)
    const calls = hungFetch()
    renderWithProviders(<Checkout cartUuid='cart-9' handleOrderRedirect={vi.fn()} handleCheckoutRedirect={vi.fn()} />)
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(bound).toHaveBeenCalledWith(30000)
    expect(calls[0].signal).toBe(timeout.signal)
    expect(screen.getByTestId('checkout-skeleton')).toBeInTheDocument()

    await act(async () => { timeout.abort(new DOMException('The operation timed out.', 'TimeoutError')) })
    expect(screen.queryByTestId('checkout-skeleton')).not.toBeInTheDocument()
    expect(screen.getByTestId('not-found')).toHaveTextContent("We couldn't load this page")
    expect(screen.queryByText('Sorry, the selected cart was not found.')).not.toBeInTheDocument()

    // Retry asks again: the skeleton, then the checkout with the cart
    bound.mockReturnValue(new AbortController().signal)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Retry' })) })
    await waitFor(() => expect(calls).toHaveLength(2))
    expect(screen.getByTestId('checkout-skeleton')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
    await act(async () => { calls[1].resolve({ json: async () => ({ result: { uuid: 'cart-9', status: 0, business_id: 1 } }) }) })
    expect(await screen.findByTestId('checkout-controller')).toHaveTextContent('cart-9')
    expect(screen.queryByTestId('not-found')).not.toBeInTheDocument()
  })
})
