import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, renderWith, themeWithValues } from '~ui/src/styles/__tests__/themeTestUtils'
import { Content, Review, ReviewItemContent } from '../styles'
import { BusinessReviews } from '../index'

vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
vi.mock('react-loading-skeleton', () => ({
  default: () => <div data-testid='skeleton' />
}))
vi.mock('~components/components/BusinessReviews', () => ({
  BusinessReviews: ({ UIComponent, ...rest }) => (
    <UIComponent
      reviewsList={{
        loading: false,
        reviews: [
          { id: 1, name: 'Jane', total: 5, created_at: '2026-01-02T10:00:00', comment: 'Great' },
          { id: 2, total: 4, created_at: '2026-01-03T10:00:00', comment: 'Fine' }
        ]
      }}
      stars={5}
      onChangeReview={vi.fn()}
      handleClickOption={vi.fn()}
      {...rest}
    />
  )
}))

// the comments are off by default (visibility business.reviews.customer_comments): a card needs them
const withComments = (edit) => themeWithValues((values) => {
  values.visibility['business.reviews.customer_comments'] = true
  return edit ? edit(values) : values
})

const DATES = /02\/01\/26|03\/01\/26/

describe('reviews: visibility business.reviews.review_date hides only the date', () => {
  it('shown: the author, the stars and the date', () => {
    const { getByText, container } = renderWithProviders(<BusinessReviews />, { theme: withComments() })
    expect(getByText('Jane')).toBeInTheDocument()
    expect(container.textContent).toMatch(DATES)
  })

  it('complete theme hidden: no date, the author and the stars stay', () => {
    const theme = withComments((values) => {
      values.visibility['business.reviews.review_date'] = false
      return values
    })
    const { getByText, container } = renderWithProviders(<BusinessReviews />, { theme })
    expect(getByText('Jane')).toBeInTheDocument()
    expect(container.querySelector('.review-avatar')).not.toBeNull()
    expect(container.textContent).not.toMatch(DATES)
  })
})

describe('reviews: components.business_reviews', () => {
  it('by default: 350px cards, 3 lines; the avatar is components.avatar, sm', () => {
    const theme = withComments()
    const avatar = theme.css.components.avatar
    expect(cssFor(renderWith(theme, <Review />).container.firstChild)).toMatch(/width: ?350px/)
    for (const isColumnMode of [false, true]) {
      const view = renderWithProviders(<BusinessReviews isColumnMode={isColumnMode} />, { theme })
      const initials = view.container.querySelector('.review-avatar')
      expect(initials.style.getPropertyValue('--ui-avatar-size')).toBe(avatar.sizes.sm.size)
      expect(initials.style.getPropertyValue('--ui-avatar-background')).toBe(avatar.base.background)
      expect(initials.style.getPropertyValue('--ui-avatar-color')).toBe(avatar.base.color)
      view.unmount()
    }
    expect(cssFor(renderWith(theme, <ReviewItemContent />).container.firstChild)).toMatch(/-webkit-line-clamp: ?3/)
  })

  it('the cards are a fixed row of 3 on a desktop and swipe on a phone with no scrollbar at any width', () => {
    const css = cssFor(renderWith(withComments(), <Content />).container.firstChild)
    expect(css).toMatch(/grid-template-columns: ?repeat\(3, ?minmax\(0, ?1fr\)\)/)
    expect(css).toMatch(/scroll-snap-type: ?x mandatory/)
    expect(css).toMatch(/scrollbar-width: ?none/)
    expect(css).toMatch(/::-webkit-scrollbar\{display: ?none/)
    expect(css).toMatch(/scroll-snap-align: ?start/)
  })

  it('its card width and the comment\'s lines; the avatar follows components.avatar', () => {
    const theme = withComments((values) => {
      Object.assign(values.components.business_reviews.base, { card_width: 300, comment_lines: 5 })
      Object.assign(values.components.avatar.base, { background: '#112233', color: '#445566', radius: 6 })
      values.components.avatar.sizes.sm.size = 30
      return values
    })
    expect(cssFor(renderWith(theme, <Review />).container.firstChild)).toMatch(/width: ?300px/)
    const view = renderWithProviders(<BusinessReviews />, { theme })
    const initials = view.container.querySelector('.review-avatar')
    expect(initials.style.getPropertyValue('--ui-avatar-size')).toBe('30px')
    expect(initials.style.getPropertyValue('--ui-avatar-background')).toBe('#112233')
    expect(initials.style.getPropertyValue('--ui-avatar-color')).toBe('#445566')
    expect(initials.style.getPropertyValue('--ui-avatar-radius')).toBe('6px')
    expect(cssFor(renderWith(theme, <ReviewItemContent />).container.firstChild)).toMatch(/-webkit-line-clamp: ?5/)
  })
})
