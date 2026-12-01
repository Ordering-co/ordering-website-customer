import React from 'react'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { feeFixture, taxFixture } from '../../__tests__/helpers/checkoutTestMocks'
import { TaxBillRows } from '../index'
import { FeeBillRows } from '../../FeeBillRows'

// the API sends "DELIVERY_TAX" as the name when its dictionary lacks the key; the bill
// must show a readable name (or the dictionary text), never the key.
const fallbackOnly = (_key, fallback) => fallback
const parsePrice = (value) => `$${value}`

const renderRows = (ui) => renderWithProviders(<table><tbody>{ui}</tbody></table>)

describe('bill rows never show a raw key', () => {
  const deliveryTax = { ...taxFixture, id: null, name: 'DELIVERY_TAX', rate: 3, target: 'delivery_fee', summary: { tax: 0.6, tax_after_discount: 0.6 } }

  it('TaxBillRows: DELIVERY_TAX reads "Delivery tax (3%)"', () => {
    const { container, queryByText } = renderRows(
      <TaxBillRows taxes={[deliveryTax]} target='delivery_fee' parsePrice={parsePrice} parseNumber={(v) => v} t={fallbackOnly} />
    )
    expect(queryByText(/DELIVERY_TAX/)).toBeNull()
    expect(container.querySelector('td').textContent).toBe('Delivery tax(3%)')
  })

  it('TaxBillRows: shows the dictionary text when the dictionary has the key', () => {
    const t = (key, fallback) => (key === 'DELIVERY_TAX' ? 'Impuesto de entrega' : fallback)
    const { container } = renderRows(
      <TaxBillRows taxes={[deliveryTax]} target='delivery_fee' parsePrice={parsePrice} parseNumber={(v) => v} t={t} />
    )
    expect(container.querySelector('td').textContent).toBe('Impuesto de entrega(3%)')
  })

  it('FeeBillRows: a key-shaped fee name reads as text', () => {
    const { container, queryByText } = renderRows(
      <FeeBillRows fees={[{ ...feeFixture, name: 'PLATFORM_FEE' }]} parsePrice={parsePrice} t={fallbackOnly} />
    )
    expect(queryByText(/PLATFORM_FEE/)).toBeNull()
    expect(container.querySelector('td').textContent).toContain('Platform fee')
  })
})
