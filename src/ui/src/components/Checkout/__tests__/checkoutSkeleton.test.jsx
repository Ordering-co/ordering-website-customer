import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { CheckoutSkeleton } from '../CheckoutSkeleton'

// the checkout while its cart is asked for has the structure of the design that is selected. The boxes are
// measured in a browser (e2e/web/checkout-skeleton.spec.js); here, which parts each design draws.

const viewport = vi.hoisted(() => ({ width: 1440, height: 900 }))
// the setup draws every Skeleton as a div: here the real one (a span), as the page has it
vi.unmock('react-loading-skeleton')
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => viewport }))

const parts = () => ({
  root: document.querySelector('[data-doc-section=checkout][data-skeleton]'),
  details: document.querySelector('[data-doc-section=checkout-details]'),
  summary: document.querySelector('[data-doc-section=checkout-review-and-submit]'),
  title: document.querySelector('.checkout-title'),
  blocks: document.querySelectorAll('.block-head').length,
  cards: document.querySelectorAll('section').length,
  steps: document.querySelectorAll('nav li').length
})

describe('the checkout skeleton follows the design', () => {
  it('classic: the title and the cards of the two steps, and the summary', () => {
    renderWithProviders(<CheckoutSkeleton template='classic' />)
    const found = parts()
    expect(found.root).toHaveAttribute('aria-busy', 'true')
    expect(found.details).toBeInTheDocument()
    expect(found.summary).toBeInTheDocument()
    expect(found.title).toBeInTheDocument()
    expect(found.blocks).toBe(0)
    expect(found.steps).toBe(0)
  })

  it('single_page: the title and the blocks of one sheet, and the summary', () => {
    renderWithProviders(<CheckoutSkeleton template='single_page' />)
    const found = parts()
    expect(found.title).toBeInTheDocument()
    expect(found.blocks).toBe(3)
    expect(found.summary).toBeInTheDocument()
  })

  it('steps: the steps and the first question; the summary only with room beside it', () => {
    renderWithProviders(<CheckoutSkeleton template='steps' />)
    expect(parts().steps).toBe(3)
    expect(parts().title).toBeNull()
    expect(parts().summary).toBeInTheDocument()
  })

  it('steps on a phone has no summary column', () => {
    viewport.width = 390
    renderWithProviders(<CheckoutSkeleton template='steps' />)
    expect(parts().steps).toBe(3)
    expect(parts().summary).toBeNull()
    viewport.width = 1440
  })

  it('has nothing to focus', () => {
    renderWithProviders(<CheckoutSkeleton template='classic' />)
    for (const control of document.querySelectorAll('[data-skeleton] :is(button, input, a[href])')) expect(control).toHaveAttribute('tabindex', '-1')
  })
})
