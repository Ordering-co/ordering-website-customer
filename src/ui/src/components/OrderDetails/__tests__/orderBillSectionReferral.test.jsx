import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { OrderBillSection } from '../OrderBillSection'
import { defaultTheme } from '~ui/src/styles/__tests__/themeTestUtils'

vi.mock('~components/contexts/LanguageContext', () => ({
  useLanguage: () => [{}, (key, fallback) => (key === 'REFERRAL_DISCOUNT' ? 'Referral discount' : fallback)]
}))
vi.mock('~components/contexts/UtilsContext', () => ({
  useUtils: () => [{ parsePrice: (value) => `$${Number(value).toFixed(2)}`, parseNumber: (value) => value }]
}))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: {} }]
}))

const order = {
  id: 1,
  delivery_type: 1,
  summary: { subtotal: 20, discount: 5, subtotal_with_discount: 15, total: 15, referral: { name: 'Referral', role: 'invitee', amount: 5, applied: true } },
  offers: [],
  taxes: [],
  fees: []
}

const renderBill = (overrides = {}) => renderWithProviders(
  <OrderBillSection order={{ ...order, ...overrides }} />,
  { theme: defaultTheme }
)

describe('OrderBillSection referral discount', () => {
  it('names the referral discount row', () => {
    const { getByText, queryByText } = renderBill()
    expect(getByText('Referral discount')).toBeInTheDocument()
    expect(queryByText('Discount')).toBeNull()
  })

  it('keeps Discount when the amount does not match', () => {
    const { getByText } = renderBill({ summary: { ...order.summary, discount: 7 } })
    expect(getByText('Discount')).toBeInTheDocument()
  })
})
