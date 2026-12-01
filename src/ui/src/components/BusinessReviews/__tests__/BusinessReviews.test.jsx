import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, renderWith, themeWithValues } from '~ui/src/styles/__tests__/themeTestUtils'
import { ProgressBar } from '~ui/src/styles/Progress'
import { ReviewsProgressContent } from '../styles'
import { BusinessReviews } from '../index'

vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
vi.mock('react-loading-skeleton', () => ({
  default: () => <div data-testid='skeleton' />
}))

vi.mock('~components/components/BusinessReviews', () => ({
  BusinessReviews: ({ UIComponent, ...rest }) => (
    <UIComponent
      reviewsList={{ loading: false, reviews: rest.reviews || [{ id: 1, name: 'Jane', quality: 5, created_at: '2026-01-01', comment: 'Great' }] }}
      stars={5}
      onChangeReview={vi.fn()}
      handleClickOption={vi.fn()}
      {...rest}
    />
  )
}))

// the cards need the comments (visibility business.reviews.customer_comments, on by default)
const withComments = themeWithValues((values) => {
  values.visibility['business.reviews.customer_comments'] = true
  return values
})
// a store that saved them hidden
const withoutComments = themeWithValues((values) => {
  values.visibility['business.reviews.customer_comments'] = false
  return values
})

const review = (id, total, comment, extra = {}) => ({ id, total, comment, created_at: `2026-01-0${id}T10:00:00`, ...extra })

describe('BusinessReviews', () => {
  it('renders review author name', () => {
    const { getByText } = renderWithProviders(<BusinessReviews />, { theme: withComments })
    expect(getByText('Jane')).toBeInTheDocument()
  })

  describe('the stars of a review', () => {
    const RATED = { loading: false, reviews: [{ id: 1, name: 'Jane', total: 4.5, created_at: '2026-01-01', comment: 'Great' }] }

    it('complete theme: components.rating sm, one image named by the rating', () => {
      const theme = themeWithValues((values) => {
        values.visibility['business.reviews.customer_comments'] = true
        return values
      })
      const { getByRole, container } = renderWithProviders(<BusinessReviews reviewsList={RATED} stars={3} />, { theme })
      // the average of the summary has its own image (3 of 5), the review's is the one named by its rating
      const stars = getByRole('img', { name: '4.5 of 5 stars' })
      expect(stars.querySelectorAll('[data-slot=rating-star]')).toHaveLength(5)
      expect(stars.querySelector('[data-slot=rating-cut]').style.width).toBe('50%')
      expect(stars.style.getPropertyValue('--ui-rating-gap')).toBe(`${theme.values.tokens.space.xs}px`)
      expect(container.querySelector('.star-fill')).toBeNull()
    })
  })

  it('the average and the ratings count are one line under the title, over the fixed cart bar', () => {
    const { getByText } = renderWithProviders(<BusinessReviews />, { theme: withComments })
    const ratings = getByText('1 Ratings').closest('.ratings')
    expect(ratings).toHaveTextContent('5.0')
    // a flex item honors z-index without a position: any value paints it over the cart bar
    expect(window.getComputedStyle(ratings.parentElement).display).toBe('flex')
    expect(['', 'auto']).toContain(window.getComputedStyle(ratings).zIndex)
  })

  describe('with comments', () => {
    const LIST = {
      loading: false,
      reviews: [
        review(1, 5, 'Oldest five'),
        review(2, 3, 'Meh'),
        review(3, 5, 'Newest five', { name: 'Ana' }),
        review(4, 4, 'Four stars'),
        review(5, 5, '   '),
        review(6, 2, '')
      ]
    }

    it('shows the 3 best reviews that say something (rating, then newest), each with comment, author and date', () => {
      const { container, getByText, queryByText } = renderWithProviders(<BusinessReviews reviewsList={LIST} reviewsCount={6} stars={4} />, { theme: withComments })
      const cards = [...container.querySelectorAll('.reviews-row > div')]
      expect(cards.map((card) => card.querySelector('div:nth-child(2)').textContent)).toEqual(['Newest five', 'Oldest five', 'Four stars'])
      expect(getByText('Ana')).toBeInTheDocument()
      expect(cards[0].textContent).toMatch(/03\/01\/26/)
      // a review with no comment or a lower rating has no card
      expect(queryByText('Meh')).toBeNull()
    })

    it('the ratings count includes the reviews with no comment; the link counts those that say something', () => {
      const { getByText, getByRole } = renderWithProviders(<BusinessReviews reviewsList={LIST} reviews={LIST.reviews} reviewsCount={6} stars={4} />, { theme: withComments })
      expect(getByText('6 Ratings')).toBeInTheDocument()
      expect(getByRole('button', { name: 'View all 4 reviews' })).toBeInTheDocument()
    })

    it('a full name from the API is reduced to "Name L."', () => {
      const { container } = renderWithProviders(<BusinessReviews reviewsList={{ loading: false, reviews: [review(1, 5, 'Fine', { name: 'Laura Smithwick' })] }} />, { theme: withComments })
      expect(container.querySelector('.reviews-row h3')).toHaveTextContent('Laura S.')
      expect(container.innerHTML).not.toContain('Smithwick')
    })

    it('the swipeable row is a labelled region the keyboard reaches', () => {
      const { getByRole } = renderWithProviders(<BusinessReviews />, { theme: withComments })
      const row = getByRole('region', { name: 'Reviews' })
      expect(row).toHaveAttribute('tabindex', '0')
      expect(row).toHaveClass('reviews-row')
    })

    it('the link shows only when there is more to read than the cards: more reviews, or a cut comment', () => {
      const three = { loading: false, reviews: [review(1, 5, 'One'), review(2, 5, 'Two'), review(3, 5, 'Three')] }
      const view = renderWithProviders(<BusinessReviews reviewsList={three} />, { theme: withComments })
      expect(view.queryByRole('button', { name: /View all/ })).toBeNull()
      view.unmount()
      // a comment cut by its lines: the dialog reads it whole
      const scroll = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(120)
      const client = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(60)
      const cut = renderWithProviders(<BusinessReviews reviewsList={three} />, { theme: withComments })
      expect(cut.getByRole('button', { name: 'View all 3 reviews' })).toBeInTheDocument()
      scroll.mockRestore()
      client.mockRestore()
    })

    it('the dialog reads each comment whole: no line cut', () => {
      const { container } = renderWithProviders(<BusinessReviews isColumnMode />, { theme: withComments })
      expect(cssFor(container.querySelector('[data-review-comment]'))).not.toMatch(/line-clamp/)
    })

    it('never invents an author: a review with no name has none (no "Guest")', () => {
      const { container, queryByText } = renderWithProviders(<BusinessReviews reviewsList={{ loading: false, reviews: [review(1, 5, 'Fine')] }} />, { theme: withComments })
      expect(container.querySelector('.reviews-row h3')).toBeNull()
      expect(container.querySelector('.review-avatar')).toBeNull()
      expect(queryByText('Guest')).toBeNull()
    })

    it('"View all N reviews" opens the dialog of every review that says something; Close closes it', async () => {
      const view = renderWithProviders(<BusinessReviews reviewsList={LIST} reviews={LIST.reviews} stars={4} />, { theme: withComments })
      fireEvent.click(view.getByRole('button', { name: 'View all 4 reviews' }))
      const dialog = await view.findByRole('dialog')
      expect(within(dialog).getAllByRole('heading', { level: 3 }).length).toBeGreaterThan(0)
      expect(within(dialog).getByText('Meh')).toBeInTheDocument()
      expect(within(dialog).queryByRole('button', { name: /View all/ })).toBeNull()
      fireEvent.click(view.getByRole('button', { name: 'Close' }))
      await waitFor(() => expect(view.queryByRole('dialog')).toBeNull())
    })
  })

  describe('only ratings (no comment): the block is the average and the count in one line', () => {
    const RATINGS = { loading: false, reviews: [review(1, 5, ''), review(2, 4, '  ')] }

    it('no cards, no link', () => {
      const { container, getByText, queryByRole } = renderWithProviders(<BusinessReviews reviewsList={RATINGS} stars={4.5} />, { theme: withComments })
      expect(getByText('2 Ratings')).toBeInTheDocument()
      expect(container.querySelector('#content')).toBeNull()
      expect(queryByRole('button', { name: /View all/ })).toBeNull()
    })

    it('comments hidden by the theme: the same line, no card of stars alone', () => {
      const { container, getByText } = renderWithProviders(<BusinessReviews />, { theme: withoutComments })
      expect(getByText('1 Ratings')).toBeInTheDocument()
      expect(container.querySelector('#content')).toBeNull()
    })

    it('comments hidden: the dialog shows the rating and the count, not "No reviews"', () => {
      const { container, getByText, queryByText } = renderWithProviders(<BusinessReviews isColumnMode reviewsCount={9} stars={4.5} />, { theme: withoutComments })
      expect(getByText('9 Ratings')).toBeInTheDocument()
      expect(queryByText('No reviews')).toBeNull()
      expect(container.querySelector('#content')).toBeNull()
    })
  })

  describe('no reviews', () => {
    const EMPTY = { loading: false, reviews: [] }

    it('the page shows no card and no link', () => {
      const { container, queryByRole } = renderWithProviders(<BusinessReviews reviewsList={EMPTY} />, { theme: withComments })
      expect(container.querySelector('#content')).toBeNull()
      expect(queryByRole('button', { name: /View all/ })).toBeNull()
    })

    it('complete theme: the empty state of the app (NotFoundSource, empty.not_found) in the dialog, an h3 under the title', () => {
      const theme = themeWithValues((values) => ({ ...values, images: { ...values.images, 'empty.not_found': 'https://cdn.test/nf.png' } }))
      const { container, getByRole } = renderWithProviders(<BusinessReviews reviewsList={EMPTY} isColumnMode />, { theme })
      expect(getByRole('heading', { level: 3, name: 'No reviews' })).toBeInTheDocument()
      expect(container.querySelector('#not-found-source img')).toHaveAttribute('src', 'https://cdn.test/nf.png')
      expect(container.querySelector('#content')).toBeNull()
    })
  })

  describe('the average rating bar', () => {
    it('theme: the container only holds components.progress sm (and the marks)', () => {
      const completeTheme = themeWithValues()
      const { getByTestId, getByRole } = renderWith(completeTheme, (
        <ReviewsProgressContent data-testid='content'>
          <ProgressBar size='sm' value={80} aria-label='Customers reviews' />
        </ReviewsProgressContent>
      ))
      const css = cssFor(getByTestId('content'))
      expect(css).not.toContain('height:4px')
      expect(css).not.toContain('background:')
      expect(css).toContain('display:grid')
      expect(cssFor(getByRole('progressbar'))).toContain(`height:${completeTheme.values.components.progress.sizes.sm.height}px`)
    })
  })
})
