import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, renderHook, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { HelpStaticPage, useHelpTopics } from '../index'

const api = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('~components/contexts/ApiContext', () => {
  const tuple = [{ pages: () => ({ get: api.get }) }, {}]
  return { useApi: () => tuple }
})

const topic = { id: 'order', slug: 'helpOrder' }
const answer = (result, extra = {}) => ({ status: 200, content: { error: false, result }, ...extra })

describe('HelpStaticPage: the text of a topic', () => {
  it('a ready topic is its page, in the topic body', () => {
    const { container } = renderWithProviders(<HelpStaticPage state={{ phase: 'ready', html: '<p>Help body</p>' }} />)
    expect(container.querySelector('[data-doc-section="help-topic-body"]')).toHaveTextContent('Help body')
  })

  it('loading is a status with the final shape; failing is an alert with Retry; empty says there is no information', () => {
    const retry = vi.fn()
    const loading = renderWithProviders(<HelpStaticPage state={{ phase: 'loading' }} />)
    expect(loading.getByRole('status')).toHaveTextContent('Loading the topic…')
    loading.unmount()
    const failed = renderWithProviders(<HelpStaticPage state={{ phase: 'error' }} onRetry={retry} />)
    expect(failed.getByRole('alert')).toHaveTextContent('We couldn’t load this topic')
    fireEvent.click(failed.getByRole('button', { name: 'Retry' }))
    expect(retry).toHaveBeenCalledTimes(1)
    failed.unmount()
    const empty = renderWithProviders(<HelpStaticPage state={{ phase: 'empty' }}><button type='button'>Write to us</button></HelpStaticPage>)
    expect(empty.getByText('This topic has no information yet')).toBeInTheDocument()
    expect(empty.getByRole('button', { name: 'Write to us' })).toBeInTheDocument()
  })

  it('a topic that was not asked for draws nothing', () => {
    expect(renderWithProviders(<HelpStaticPage />).container).toBeEmptyDOMElement()
  })
})

describe('useHelpTopics', () => {
  it('asks for a topic once and gives its page cleaned of the owner\'s styles and scripts', async () => {
    api.get.mockReset().mockResolvedValue(answer({ body: '<p style="color:red">Hi</p><script>x()</script><style>p{}</style>', updated_at: '2026-10-01' }))
    const { result } = renderHook(() => useHelpTopics())
    result.current.request(topic)
    result.current.request(topic)
    await waitFor(() => expect(result.current.topics.order.phase).toBe('ready'))
    expect(result.current.topics.order).toEqual({ phase: 'ready', html: '<p>Hi</p>', updated: '2026-10-01' })
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it('a page without text, or one the CMS does not have (404), is empty; any other failure is an error, and retry asks again', async () => {
    api.get.mockReset().mockResolvedValueOnce(answer({ body: '  ' }))
    const { result } = renderHook(() => useHelpTopics())
    result.current.request(topic)
    await waitFor(() => expect(result.current.topics.order.phase).toBe('empty'))

    api.get.mockResolvedValueOnce({ status: 404, content: { error: true, result: ['Not found'] } })
    result.current.retry(topic)
    await waitFor(() => expect(result.current.topics.order.phase).toBe('empty'))

    api.get.mockResolvedValueOnce({ status: 500, content: { error: true, result: ['Oops'] } })
    result.current.retry(topic)
    await waitFor(() => expect(result.current.topics.order.phase).toBe('error'))

    api.get.mockRejectedValueOnce(new Error('network'))
    result.current.retry(topic)
    await waitFor(() => expect(result.current.topics.order.phase).toBe('error'))

    api.get.mockResolvedValueOnce(answer({ body: '<p>Back</p>' }))
    result.current.retry(topic)
    await waitFor(() => expect(result.current.topics.order.phase).toBe('ready'))
  })

  it('a page that answers after the customer left changes nothing and does not fail', async () => {
    let finish
    api.get.mockReset().mockReturnValue(new Promise((resolve) => { finish = resolve }))
    const { result, unmount } = renderHook(() => useHelpTopics())
    result.current.request(topic)
    unmount()
    finish(answer({ body: '<p>Late</p>' }))
    await Promise.resolve()
    expect(api.get).toHaveBeenCalledTimes(1)
  })
})
