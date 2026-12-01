import React from 'react'
import { describe, expect, it } from 'vitest'
import { waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, renderWith, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { DialogOverlay } from '../../Overlay/overlays'
import { BusinessCartContent as ListingCartContent } from '../../BusinessProductsListing/styles'
import { BusinessCartContent as LayoutCartContent } from '../../RenderProductsLayout/styles'
import { Accordion, ProductOptionsListUl } from '../../ProductItemAccordion/styles'
import { OrderBill } from '../styles'

// the cart's modal on a phone. It scrolls in one place (the modal's body), nothing in it is wider than the
// screen, and the page behind stays still while it is open.
const css = (ui) => cssFor(renderWith(themeWithValues(), ui).container.firstChild).replace(/\s+/g, '')

describe('Cart modal: one scroller ', () => {
  it.each([
    ['BusinessProductsListing', ListingCartContent],
    ['RenderProductsLayout', LayoutCartContent]
  ])('%s: the cart inside the modal does not scroll by itself (the modal body does), the card beside the menu keeps its own', (_, Content) => {
    const inModal = css(<Content isModal />)
    // a nested `overflow: auto` drew a second scrollbar and held the sticky Checkout against its own box
    expect(inModal).toContain('overflow:visible;')
    expect(inModal).toContain('max-height:none;')
    const card = css(<Content maxHeight={600} />)
    expect(card).toContain('max-height:600px;')
    expect(card).toContain('overflow:auto;')
    expect(card).not.toContain('overflow:visible;')
  })
})

describe('Cart modal: nothing wider than the screen ', () => {
  it('a line, its options and the bill break a long word instead of widening the cart', () => {
    // the line's info column may shrink under its content; its name breaks anywhere
    const line = css(<Accordion />)
    expect(line).toMatch(/\.product-info\{[^}]*min-width:0;/)
    expect(line).toMatch(/\.item-name\{overflow-wrap:anywhere;/)
    expect(css(<ProductOptionsListUl />)).toContain('overflow-wrap:anywhere;')
    // the bill's label column: a table never makes a column narrower than its longest word
    expect(css(<OrderBill />)).toMatch(/trtd:nth-child\(1\)\{overflow-wrap:anywhere;\}/)
  })
})

describe('Cart modal: the page behind stays fixed while it is open ', () => {
  const locked = () => document.documentElement.hasAttribute('data-base-ui-scroll-locked') || document.body.style.overflowY === 'hidden' || document.body.style.overflow === 'hidden'

  it('locks the page while the modal is open, keeps it locked under a nested one and restores the page on the last close', async () => {
    const outer = renderWithProviders(<DialogOverlay open title='Cart'><p>cart</p></DialogOverlay>)
    await outer.findByRole('dialog', { name: 'Cart' })
    await waitFor(() => expect(locked()).toBe(true))

    const inner = renderWithProviders(<DialogOverlay open title='Confirm'><p>sure</p></DialogOverlay>)
    await inner.findByRole('dialog', { name: 'Confirm' })
    inner.unmount()
    await new Promise((resolve) => setTimeout(resolve, 30))
    // the modal below is still open: the page is still fixed
    expect(locked()).toBe(true)

    outer.unmount()
    await waitFor(() => expect(locked()).toBe(false))
    expect(document.body.style.overflowY).toBe('')
    expect(document.body.style.position).toBe('')
    expect(document.documentElement.hasAttribute('data-base-ui-scroll-locked')).toBe(false)
  })
})
