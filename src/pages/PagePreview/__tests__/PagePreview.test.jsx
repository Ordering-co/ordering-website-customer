import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Helmet } from 'react-helmet'
import { act, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { PagePreview } from '..'
import { PREVIEW_ERROR, PREVIEW_MESSAGE, PREVIEW_READY } from '../previewPage'

vi.mock('../../Landing/chrome/Header', () => ({ LandingHeader: () => <header data-testid='header' /> }))
vi.mock('../../Landing/chrome/Footer', () => ({ LandingFooter: () => <footer data-testid='footer' /> }))
vi.mock('~components/contexts/LanguageContext', () => ({
  useLanguage: () => [{ language: { code: globalThis.__languageForTest ?? 'en' } }, (key, fallback) => fallback ?? key]
}))
vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../Landing/__tests__/landingFixtures')
  return { useApi: () => [api] }
})
vi.mock('~/utils/siteNavigation', () => ({ useSiteNavigation: () => ({ navigation: null, loading: false }) }))
// a section that fails while it draws
vi.mock('~ui/src/components/PageSections', () => ({
  PageSections: ({ sections }) => {
    if (sections.some((section) => section.type === 'boom')) throw new Error('section failed')
    return sections.map((section) => <p key={section.id} data-testid='section'>{section.text.title}</p>)
  }
}))

const site = themeWithValues((values) => { values.site.experience = 'full_website'; values.site.mode = 'marketplace'; values.site.name = 'Luna'; return values })
const DASHBOARD = 'https://dashboard.ordering.co'
const draft = {
  slug: 'contact',
  name: 'Contact',
  sections: [{ id: 'intro', type: 'rich_text', order: 0, visible: true, settings: {} }],
  translations: { en: { name: 'Contact us', section_texts: { intro: { title: 'Hello' } } }, es: { name: 'Contáctanos', section_texts: { intro: { title: 'Hola' } } } }
}
const send = (data, origin = DASHBOARD, source = window.parent) => act(async () => {
  window.dispatchEvent(new MessageEvent('message', { data, origin, source }))
})
const mount = () => renderWithProviders(<PagePreview />, { theme: site, initialEntries: ['/__preview/page'] })

describe('PagePreview (/__preview/page)', () => {
  let parent
  beforeEach(() => {
    // the page in a frame: its parent is the Dashboard's window
    parent = { postMessage: vi.fn() }
    vi.spyOn(window, 'parent', 'get').mockReturnValue(parent)
  })
  afterEach(() => {
    delete globalThis.__languageForTest
    vi.restoreAllMocks()
  })

  // the messages in order; one with no known parent goes to each allowed origin, which is the same message said again
  const sent = () => parent.postMessage.mock.calls.map(([message]) => message).filter((message, at, all) => JSON.stringify(message) !== JSON.stringify(all[at - 1]))

  it('is never indexed and answers ready when it listens', () => {
    mount()
    expect(Helmet.peek().metaTags.find((meta) => meta.name === 'robots').content).toBe('noindex,nofollow')
    expect(sent()).toEqual([{ type: PREVIEW_READY }])
    // no referrer to name: it goes to each allowed origin, never to '*'
    const origins = parent.postMessage.mock.calls.map(([, origin]) => origin)
    expect(origins).toContain(DASHBOARD)
    expect(origins).not.toContain('*')
  })

  it('a referrer that is not allowed does not name the target: no message goes to \'*\' or to that origin', () => {
    vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://evil.example.com/framer')
    mount()
    const origins = parent.postMessage.mock.calls.map(([, origin]) => origin)
    expect(origins).toContain(DASHBOARD)
    expect(origins).not.toContain('*')
    expect(origins).not.toContain('https://evil.example.com')
  })

  it('an allowed referrer is the only target of the ready message', () => {
    vi.spyOn(document, 'referrer', 'get').mockReturnValue(`${DASHBOARD}/sites/3/pages`)
    mount()
    expect(parent.postMessage.mock.calls).toEqual([[{ type: PREVIEW_READY }, DASHBOARD]])
  })

  it('shows the skeleton until the page arrives, then the page in the current language between the home\'s header and footer', async () => {
    const { container } = mount()
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
    await send({ type: PREVIEW_MESSAGE, page: draft })
    expect(screen.getByRole('heading', { level: 1, name: 'Contact us' })).toBeInTheDocument()
    expect(screen.getByTestId('section')).toHaveTextContent('Hello')
    expect(screen.getByTestId('header')).toBeInTheDocument()
    expect(screen.getByTestId('footer')).toBeInTheDocument()
  })

  it('draws the last page it was sent, in the language of the visitor', async () => {
    globalThis.__languageForTest = 'es'
    mount()
    await send({ type: PREVIEW_MESSAGE, page: draft })
    expect(screen.getByRole('heading', { level: 1, name: 'Contáctanos' })).toBeInTheDocument()
    await send({ type: PREVIEW_MESSAGE, page: { ...draft, translations: { es: { name: 'Otra', section_texts: { intro: { title: 'Adiós' } } } } } })
    expect(screen.getByRole('heading', { level: 1, name: 'Otra' })).toBeInTheDocument()
    expect(screen.getByTestId('section')).toHaveTextContent('Adiós')
  })

  it('ignores messages from origins that are not allowed, from other windows and of other types', async () => {
    mount()
    await send({ type: PREVIEW_MESSAGE, page: draft }, 'https://evil.example.com')
    await send({ type: PREVIEW_MESSAGE, page: draft }, DASHBOARD, window)
    await send({ type: 'something-else', page: draft })
    await send('text')
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
    expect(sent()).toEqual([{ type: PREVIEW_READY }])
  })

  it('takes localhost in development', async () => {
    mount()
    await send({ type: PREVIEW_MESSAGE, page: draft }, 'http://localhost:5173')
    expect(screen.getByRole('heading', { level: 1, name: 'Contact us' })).toBeInTheDocument()
  })

  it('tells the Dashboard, at the origin of its first message, when the page it sent is not valid', async () => {
    mount()
    await send({ type: PREVIEW_MESSAGE, page: 'not a page' })
    expect(sent().at(-1)).toEqual({ type: PREVIEW_ERROR, message: 'The page to preview is not valid' })
    expect(parent.postMessage.mock.calls.at(-1)[1]).toBe(DASHBOARD)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    // the next valid one replaces the error
    await send({ type: PREVIEW_MESSAGE, page: draft })
    expect(screen.getByRole('heading', { level: 1, name: 'Contact us' })).toBeInTheDocument()
  })

  it('tells the Dashboard when a section fails while it draws, and keeps the error view', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mount()
    await send({ type: PREVIEW_MESSAGE, page: { ...draft, sections: [{ id: 'x', type: 'boom' }] } })
    expect(sent().at(-1)).toEqual({ type: PREVIEW_ERROR, message: 'section failed' })
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await send({ type: PREVIEW_MESSAGE, page: draft })
    expect(screen.getByRole('heading', { level: 1, name: 'Contact us' })).toBeInTheDocument()
  })

  it('ends the wait for a page in the error with "Retry", which says ready again', async () => {
    vi.useFakeTimers()
    try {
      mount()
      await act(async () => { await vi.advanceTimersByTimeAsync(20001) })
      expect(sent().at(-1)).toEqual({ type: PREVIEW_ERROR, message: 'The Dashboard did not send a page to preview' })
      expect(screen.getByRole('alert')).toBeInTheDocument()
      await act(async () => { screen.getByRole('button', { name: 'Retry' }).click() })
      expect(sent().filter((message) => message.type === PREVIEW_READY)).toHaveLength(2)
      expect(screen.queryByRole('alert')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})
