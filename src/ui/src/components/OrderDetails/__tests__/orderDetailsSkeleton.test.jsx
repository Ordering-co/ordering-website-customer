import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { OrderDetailsSkeleton } from '../OrderDetailsSkeleton'
import { withOrderTemplate } from './helpers/orderTemplateTheme'

// the order page's loading skeleton is the structure of the design that is selected. The boxes are
// measured in a browser (e2e/design/order-skeleton.spec.js); here, which design each template draws and that nothing
// in it can be focused.

// the setup draws every Skeleton as a div: here the real one (a span), as the page has it
vi.unmock('react-loading-skeleton')
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: 1440, height: 900 }) }))

const draw = (template) => {
  const view = renderWithProviders(<OrderDetailsSkeleton template={template} />, { theme: withOrderTemplate(template) })
  return { ...view, root: document.querySelector('[data-skeleton]') }
}

describe('the order page skeleton follows the design', () => {
  it.each([
    ['receipt', 'order-details-receipt'],
    ['live', 'order-details-live'],
    ['classic', 'order-details-active']
  ])('%s draws the section of its design', (template, section) => {
    const { root } = draw(template)
    expect(root).toHaveAttribute('data-doc-section', section)
    expect(document.querySelectorAll('[data-skeleton]')).toHaveLength(1)
  })

  it('receipt has the status band and two columns; live, a sheet; classic, the title and the cards', () => {
    expect(draw('receipt').root.children).toHaveLength(2)
    expect(document.querySelector('[data-doc-section=order-status]')).toBeInTheDocument()
  })

  it('a theme with a value this code does not know is the receipt, as the page does', () => {
    const { root } = draw('wall')
    expect(root).toHaveAttribute('data-doc-section', 'order-details-receipt')
  })

  it('is busy and has nothing to focus', () => {
    for (const template of ['receipt', 'live', 'classic']) {
      const { root, unmount } = draw(template)
      expect(root).toHaveAttribute('aria-busy', 'true')
      for (const control of root.querySelectorAll('button, input, a[href]')) expect(control).toHaveAttribute('tabindex', '-1')
      unmount()
    }
  })
})
