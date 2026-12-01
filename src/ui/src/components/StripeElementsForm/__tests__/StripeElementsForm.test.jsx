import React from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadStripe } from '@stripe/stripe-js/pure'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { buildAppTheme } from '~/utils/appTheme'
import { stripeAppearance } from '~ui/src/design-system/lib/sdkStyle'
import { StripeElementsForm } from '../index'

const observeElements = vi.hoisted(() => vi.fn())

vi.mock('@stripe/stripe-js/pure', () => ({
  loadStripe: vi.fn()
}))
vi.mock('~ui/src/components/CardForm', async () => {
  const { useElements } = await import('@stripe/react-stripe-js')
  return {
    CardForm: ({ cardsGateway }) => {
      const elements = useElements()
      observeElements(elements)
      return elements && <div data-testid='card-form' data-cards-gateway={cardsGateway} />
    }
  }
})
vi.mock('~ui/src/components/StripeMethodForm', () => ({
  StripeMethodForm: () => <div data-testid='stripe-method-form' />
}))

vi.mock('~components/components/StripeElementsForm', () => ({
  StripeElementsForm: ({ UIComponent, ...rest }) => (
    <UIComponent
      publicKey='pk_test_123'
      handleSource={vi.fn()}
      businessId={1}
      requirements={[]}
      onNewCard={vi.fn()}
      toSave
      onCancel={vi.fn()}
      paymethod='card'
      cart={{ total: 10 }}
      handlePlaceOrder={vi.fn()}
      methodsPay={[]}
      {...rest}
    />
  )
}))

const theme = buildAppTheme(null, { version: 2, values: { components: { theme: { base: { appearance: 'auto' } } } } })
const renderForm = (props) => render(
  <ThemeProvider theme={theme}>
    <StripeElementsForm {...props} />
  </ThemeProvider>
)

const createElements = vi.fn(() => ({ update: vi.fn() }))
const stripe = {
  elements: createElements,
  createToken: vi.fn(),
  createPaymentMethod: vi.fn(),
  confirmCardPayment: vi.fn()
}

beforeEach(() => {
  createElements.mockClear()
  observeElements.mockClear()
  loadStripe.mockClear().mockResolvedValue(stripe)
})

afterEach(async () => {
  await act(async () => {
    document.documentElement.removeAttribute('data-appearance')
  })
})

describe('StripeElementsForm', () => {
  it('renders the card form inside Stripe Elements', async () => {
    const { findByTestId } = renderForm()
    expect(await findByTestId('card-form')).toBeInTheDocument()
  })

  it('hands the cards gateway to the card form', async () => {
    const { findByTestId } = renderForm({ cardsGateway: 'stripe_connect_v2' })
    expect(await findByTestId('card-form')).toHaveAttribute('data-cards-gateway', 'stripe_connect_v2')
  })

  it('updates the same classic Elements instance once when the website turns dark', async () => {
    document.documentElement.dataset.appearance = 'light'
    const { findByTestId, getByTestId } = renderForm()
    const card = await findByTestId('card-form')
    const elements = createElements.mock.results[0].value
    const [initialOptions] = createElements.mock.calls[0]
    expect(initialOptions).toMatchObject({ appearance: stripeAppearance(theme) })
    expect(initialOptions).not.toHaveProperty('clientSecret')
    expect(initialOptions).not.toHaveProperty('mode')
    expect(observeElements).toHaveBeenLastCalledWith(elements)
    expect(elements.update).not.toHaveBeenCalled()

    await act(async () => {
      document.documentElement.dataset.appearance = 'dark'
    })

    expect(getByTestId('card-form')).toBe(card)
    expect(loadStripe).toHaveBeenCalledTimes(1)
    expect(createElements).toHaveBeenCalledTimes(1)
    expect(observeElements).toHaveBeenLastCalledWith(elements)
    expect(elements.update).toHaveBeenCalledExactlyOnceWith({ appearance: stripeAppearance(theme.dark) })
  })
})
