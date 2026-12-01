import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '~ui/src/styles/__tests__/themeTestUtils'
import { BusinessReviews } from '../index'

// The business payload names no reviewer; the public list of its reviews does. Only "Name L." is kept.

vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
vi.mock('react-loading-skeleton', () => ({ default: () => <div data-testid='skeleton' /> }))

const reads = vi.hoisted(() => ({ read: vi.fn() }))
vi.mock('~/pages/Landing/landingReads', async (original) => ({ ...(await original()), read: reads.read }))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://api.test/v400/en/project' }] }))

vi.mock('~components/components/BusinessReviews', () => ({
  BusinessReviews: ({ UIComponent, ...rest }) => (
    <UIComponent
      reviewsList={{
        loading: false,
        reviews: [
          { id: 1, total: 5, created_at: '2026-01-02T10:00:00', comment: 'Great' },
          { id: 2, total: 4, created_at: '2026-01-01T10:00:00', comment: 'Fine' },
          { id: 3, total: 3, created_at: '2025-12-01T10:00:00', comment: 'Okay' },
          { id: 4, total: 3, created_at: '2025-11-01T10:00:00', comment: 'Meh' }
        ]
      }}
      onChangeReview={vi.fn()}
      handleClickOption={vi.fn()}
      {...rest}
    />
  )
}))

const theme = themeWithValues((values) => {
  values.visibility['business.reviews.customer_comments'] = true
  return values
})

describe('BusinessReviews: the author of a review', () => {
  beforeEach(() => { reads.read.mockReset() })

  it('reads the API\'s `author_name` ("Name L.") and nothing else of the reviewer', async () => {
    reads.read.mockResolvedValue([
      { id: 1, author_name: 'Laura S.', user: { name: 'Laura', lastname: 'Smithwick' } },
      { id: 2, author_name: null }
    ])
    const { container, findByText } = renderWithProviders(<BusinessReviews businessId={16} />, { theme })
    expect(await findByText('Laura S.')).toBeInTheDocument()
    expect(reads.read).toHaveBeenCalledWith(expect.anything(), expect.stringMatching(/^business\/16\/reviews\?params=id,author_name&orderBy=-created_at/))
    expect(reads.read).toHaveBeenCalledTimes(1)
    expect(container.innerHTML).not.toContain('Smithwick')
    // the review the API does not name has no author, not a made-up one
    expect(container.querySelectorAll('.reviews-row h3')).toHaveLength(1)
  })

  it('no read when every card already has its name, or the theme hides the comments', async () => {
    const named = { loading: false, reviews: [{ id: 1, name: 'Ana', total: 5, created_at: '2026-01-01', comment: 'Great' }] }
    renderWithProviders(<BusinessReviews businessId={16} reviewsList={named} />, { theme })
    const hidden = themeWithValues((values) => { values.visibility['business.reviews.customer_comments'] = false; return values })
    renderWithProviders(<BusinessReviews businessId={16} />, { theme: hidden })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(reads.read).not.toHaveBeenCalled()
  })

  it('the dialog opened from the block shares the read: still one request', async () => {
    reads.read.mockResolvedValue([{ id: 1, author_name: 'Laura S.' }])
    const view = renderWithProviders(<BusinessReviews businessId={16} />, { theme })
    await view.findByText('Laura S.')
    fireEvent.click(view.getByRole('button', { name: 'View all 4 reviews' }))
    const dialog = await view.findByRole('dialog')
    expect(within(dialog).getByText('Laura S.')).toBeInTheDocument()
    expect(reads.read).toHaveBeenCalledTimes(1)
  })

  it('names the fourth review in the dialog when the three cards already have their names: one request for every comment', async () => {
    reads.read.mockResolvedValue([{ id: 4, author_name: 'Dana R.' }])
    const reviews = [1, 2, 3, 4].map((id) => ({ id, total: 6 - id, created_at: `2026-01-0${id}T10:00:00`, comment: `Comment ${id}`, ...(id < 4 && { name: 'Ana' }) }))
    const view = renderWithProviders(<BusinessReviews businessId={16} reviewsList={{ loading: false, reviews }} />, { theme })
    await waitFor(() => expect(reads.read).toHaveBeenCalledTimes(1))
    fireEvent.click(view.getByRole('button', { name: 'View all 4 reviews' }))
    const dialog = await view.findByRole('dialog')
    expect(await within(dialog).findByText('Dana R.')).toBeInTheDocument()
    expect(reads.read).toHaveBeenCalledTimes(1)
  })

  it('a failed read leaves the reviews without author', async () => {
    reads.read.mockRejectedValue(new Error('network'))
    const { container, getByText } = renderWithProviders(<BusinessReviews businessId={16} />, { theme })
    await waitFor(() => expect(reads.read).toHaveBeenCalled())
    expect(getByText('Great')).toBeInTheDocument()
    expect(container.querySelector('.reviews-row h3')).toBeNull()
  })
})
