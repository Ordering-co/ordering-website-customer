import React from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '~ui/src/styles/__tests__/themeTestUtils'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { openSearchScreen } from '../../../../../__tests__/helpers/searchScreen'
import { BusinessReviews } from '../index'

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
beforeAll(() => whenLoaded())

// The search of the comments and the ranking (the average and the ratings to
// filter by), off by default (visibility business.reviews.search, .ranking).

vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
vi.mock('react-loading-skeleton', () => ({
  default: () => <div data-testid='skeleton' />
}))

const handlers = vi.hoisted(() => ({ onChangeReview: vi.fn(), handleClickOption: vi.fn() }))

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
      stars={4.5}
      {...handlers}
      {...rest}
    />
  )
}))

const withKeys = (keys) => themeWithValues((values) => {
  Object.assign(values.visibility, keys)
  return values
})

describe('reviews: the search and the ranking', () => {
  beforeEach(() => {
    handlers.onChangeReview.mockClear()
    handlers.handleClickOption.mockClear()
  })

  it('by default neither (both off)', () => {
    const { queryByRole, queryByText } = renderWithProviders(<BusinessReviews />, { theme: themeWithValues() })
    expect(queryByRole('textbox', { name: 'Search' })).toBeNull()
    expect(queryByText('Customers reviews')).toBeNull()
  })

  it('search on: a field that opens its own screen; the comments are filtered when it is sent, and the X takes the search away', async () => {
    const { getByRole } = renderWithProviders(<BusinessReviews />, { theme: withKeys({ 'business.reviews.search': true }) })
    const field = getByRole('textbox', { name: 'Search' })
    // typing alone asks for nothing; the screen counts the comments that match
    const input = await openSearchScreen(field)
    fireEvent.change(input, { target: { value: 'gre' } })
    expect(handlers.onChangeReview).not.toHaveBeenCalled()
    expect(getByRole('button', { name: /See results \(1\)/ })).toBeInTheDocument()
    fireEvent.submit(input.closest('form'))
    await waitFor(() => expect(handlers.onChangeReview).toHaveBeenLastCalledWith('gre'))
    await waitFor(() => expect(getByRole('textbox', { name: /^Search/ })).toHaveValue('gre'))
    fireEvent.click(getByRole('button', { name: 'Remove search' }))
    expect(handlers.onChangeReview).toHaveBeenLastCalledWith('')
  })

  it('ranking on: the average as a bar and a button per rating that filters by it; again, all of them', () => {
    const { getByText, getByRole } = renderWithProviders(<BusinessReviews />, { theme: withKeys({ 'business.reviews.ranking': true }) })
    expect(getByText('Customers reviews')).toBeInTheDocument()
    expect(getByRole('progressbar')).toBeInTheDocument()
    const four = getByRole('button', { name: '4 of 5 stars' })
    expect(four).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(four)
    expect(handlers.handleClickOption).toHaveBeenLastCalledWith(4)
    expect(four).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(four)
    expect(handlers.handleClickOption).toHaveBeenLastCalledWith('all')
    expect(four).toHaveAttribute('aria-pressed', 'false')
  })
})
