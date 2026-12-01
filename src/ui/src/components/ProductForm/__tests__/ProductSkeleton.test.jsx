import React from 'react'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { ProductSkeleton, ProductSkeletonContent } from '../ProductSkeleton'
import { withModalBase } from './productModalTheme'

// the product window's loading skeleton. Its boxes against the content's are asserted in a browser
// (e2e/design/product-skeleton.spec.js); here, what a DOM can say: each layout draws its own, and none of it can be
// reached by a keyboard or a screen reader.
const LAYOUTS = ['card', 'showcase', 'sheet', 'steps']
const draw = (layout, props) => renderWithProviders(<ProductSkeleton {...props} />, { theme: withModalBase(themeWithValues(), { layout }) })

describe('ProductSkeleton', () => {
  it.each(LAYOUTS)('%s: draws the photo, the heading, the groups and the action bar, busy, inert and hidden', (layout) => {
    const { container } = draw(layout)
    const root = container.querySelector('[data-doc-section=product-skeleton]')
    expect(root).toHaveAttribute('data-doc-layout', layout)
    expect(root).toHaveAttribute('aria-busy', 'true')
    expect(root).toHaveAttribute('aria-hidden', 'true')
    expect(root).toHaveAttribute('inert')
    for (const part of ['image', 'details', 'options', 'actions']) {
      expect(container.querySelector(`[data-doc-section=product-skeleton-${part}]`), part).not.toBeNull()
    }
  })

  it.each([['card', true], ['showcase', true], ['sheet', true], ['steps', false]])('%s: the option navigation is %s', (layout, navigation) => {
    const { container } = draw(layout)
    expect(container.querySelector('[data-doc-section=product-skeleton-navigation]') !== null).toBe(navigation)
  })

  it('steps: only the first group is open, as the form opens its first required one', () => {
    const { container } = draw('steps')
    expect(container.querySelectorAll('[data-doc-section=product-skeleton-options] [aria-expanded=true]')).toHaveLength(1)
    expect(container.querySelectorAll('[data-doc-section=product-skeleton-options] [aria-expanded=false]')).toHaveLength(2)
  })

  it('a product without a photo draws no photo', () => {
    const { container } = renderWithProviders(<ProductSkeletonContent hasImage={false} />, { theme: withModalBase(themeWithValues(), { layout: 'card' }) })
    expect(container.querySelector('[data-doc-section=product-skeleton-image]')).toBeNull()
    expect(container.querySelector('[data-doc-section=product-skeleton-details]')).not.toBeNull()
  })

  it('a product without a description draws no lines for it', () => {
    const parts = (props) => draw('card', props).container.querySelector('[data-doc-section=product-skeleton-details]').children.length
    expect(parts({ description: false })).toBe(parts({}) - 1)
  })
})
