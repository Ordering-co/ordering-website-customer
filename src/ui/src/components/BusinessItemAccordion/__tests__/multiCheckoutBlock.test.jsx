import React from 'react'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { businessFixture } from '../../__tests__/helpers/menuTestMocks'
import { BusinessItemAccordion } from '../index'

// the block of a store in the multi-checkout's one page design (opt-in: defaultOpen, hideBusinessName)

const cart = { products: [{ id: 1 }], valid_address: true, valid_maximum: true, minimum: 0, subtotal: 12 }
const show = (props = {}) => renderWithProviders(
  <BusinessItemAccordion business={businessFixture} cart={cart} uuid='cart-1' isProducts total={12} {...props}>
    <div>cart line</div>
  </BusinessItemAccordion>
)
const header = () => document.querySelector('[data-doc-control="business-cart-accordion"]')

describe('BusinessItemAccordion in a store block of the multi-checkout', () => {
  it('is closed by default and opens by the customer, as it always was', () => {
    show()
    expect(header()).toHaveAttribute('data-doc-state', 'collapsed')
  })

  it('defaultOpen starts with the lines on screen', () => {
    show({ defaultOpen: true })
    expect(header()).toHaveAttribute('data-doc-state', 'expanded')
  })

  it('defaultOpen leaves a closed store and an empty cart as they are', () => {
    show({ defaultOpen: true, isClosed: true })
    expect(header()).toHaveAttribute('data-doc-state', 'collapsed')
    document.body.innerHTML = ''
    show({ defaultOpen: true, isProducts: 0 })
    expect(header()).toHaveAttribute('data-doc-state', 'collapsed')
  })

  it('hideBusinessName does not print the store\'s name (the block above says it); without it the name stays', () => {
    const named = show()
    expect(named.getByRole('heading', { name: 'Demo Store' })).toBeInTheDocument()
    named.unmount()
    const quiet = show({ hideBusinessName: true })
    expect(quiet.queryByRole('heading', { name: 'Demo Store' })).toBeNull()
  })
})
