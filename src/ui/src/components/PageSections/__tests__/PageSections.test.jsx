import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { PageSections, pageSectionComponent, registerPageSection, sectionsToPaint } from '..'

const section = (id, type, extra = {}) => ({ id, type, order: 0, visible: true, settings: {}, text: {}, ...extra })
const ids = (container) => Array.from(container.querySelectorAll('[data-page-section]')).map((node) => node.id)

describe('PageSections: which sections paint, and in what order', () => {
  it('`visible: false` is out; the rest go by `order`, a tie in the order of the list', () => {
    const list = [
      section('c', 'html', { order: 2 }),
      section('hidden', 'html', { order: 0, visible: false }),
      section('b', 'html', { order: 1 }),
      section('a1', 'html', { order: 0 }),
      section('a2', 'html', { order: 0 })
    ]
    expect(sectionsToPaint(list).map((item) => item.id)).toEqual(['a1', 'a2', 'b', 'c'])
    expect(sectionsToPaint(null)).toEqual([])
    expect(sectionsToPaint([null, 'x', section('ok', 'html')]).map((item) => item.id)).toEqual(['ok'])
  })

  it('paints them in that order, each with its own id', () => {
    const { container } = renderWithProviders(
      <PageSections sections={[
        section('late', 'html', { order: 2, text: { html: '<p>late</p>' } }),
        section('off', 'html', { order: 0, visible: false, text: { html: '<p>off</p>' } }),
        section('first', 'html', { order: 1, text: { html: '<p>first</p>' } })
      ]}
      />
    )
    expect(ids(container)).toEqual(['page-section-first', 'page-section-late'])
    expect(container.textContent).not.toContain('off')
  })

  it('a type nobody paints leaves nothing, and an invalid form and an empty FAQ leave nothing', () => {
    const { container } = renderWithProviders(<PageSections sections={[section('x', 'unknown'), section('f', 'form', { settings: { form_type: 'unknown' } }), section('q', 'faq')]} />)
    expect(container).toBeEmptyDOMElement()
    expect(pageSectionComponent('unknown')).toBeNull()
    expect(pageSectionComponent('form')).not.toBeNull()
  })

  it('registerPageSection plugs a component in for a type and receives the section', () => {
    const original = pageSectionComponent('faq')
    try {
      registerPageSection('faq', ({ section: item }) => <p data-page-section='faq' id={item.id}>{item.text.title}</p>)
      renderWithProviders(<PageSections sections={[section('q', 'faq', { text: { title: 'Questions' } })]} />)
      expect(screen.getByText('Questions')).toBeInTheDocument()
    } finally {
      registerPageSection('faq', original)
    }
  })
})

describe('PageSections: the sections of the web', () => {
  it('faq: renders the localized title and valid items as native disclosures', () => {
    const { container } = renderWithProviders(<PageSections sections={[
      section('q', 'faq', { text: { title: 'Questions', items: [{ question: 'Can I order?', answer: 'See /order.' }, { question: 'Missing answer' }] } }),
      section('off', 'faq', { visible: false, text: { items: [{ question: 'Hidden question', answer: 'Hidden answer' }] } })
    ]}
    />)
    expect(ids(container)).toEqual(['page-section-q'])
    expect(screen.getByRole('heading', { level: 2, name: 'Questions' })).toBeInTheDocument()
    expect(container.querySelector('details summary')).toHaveTextContent('Can I order?')
    expect(container.querySelector('details a')).toHaveAttribute('href', '/order')
    expect(container).not.toHaveTextContent('Missing answer')
    expect(container.querySelector('script[type="application/ld+json"]')).toBeNull()
  })

  it('rich_text: a title (h2) and a body that keeps its line breaks; the photo under the text on a phone, beside it on a desktop', () => {
    const { container } = renderWithProviders(
      <PageSections sections={[section('intro', 'rich_text', { settings: { image: 'https://assets.example/kitchen.jpg' }, text: { title: 'Our kitchen', body: 'Fresh every day.\nSecond line.' } })]} />
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Our kitchen' })).toBeInTheDocument()
    const body = screen.getByText(/Fresh every day/)
    expect(getComputedStyle(body).whiteSpace).toBe('pre-line')
    const photo = container.querySelector('img')
    expect(photo.getAttribute('src')).toBe('https://assets.example/kitchen.jpg')
    // text first in the DOM (so the photo goes under it on a phone), and a photo that is decoration has no alt text
    expect(body.compareDocumentPosition(photo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(photo.getAttribute('alt')).toBe('')
  })

  it('rich_text without any text or a usable image paints nothing; an image that is not http(s) is not painted', () => {
    const { container } = renderWithProviders(<PageSections sections={[section('a', 'rich_text'), section('b', 'rich_text', { settings: { image: 'javascript:alert(1)' }, text: { body: 'Hi' } })]} />)
    expect(ids(container)).toEqual(['page-section-b'])
    expect(container.querySelector('img')).toBeNull()
  })

  it('gallery: every http(s) photo as a tile, the first row at once and the rest lazy', () => {
    const images = ['https://a.example/1.jpg', 'https://a.example/2.jpg', 'https://a.example/3.jpg', 'https://a.example/4.jpg', 'ftp://nope', 42]
    const { container } = renderWithProviders(<PageSections sections={[section('g', 'gallery', { settings: { images } })]} />)
    const tiles = Array.from(container.querySelectorAll('img'))
    expect(tiles.map((img) => img.getAttribute('src'))).toEqual(images.slice(0, 4))
    expect(tiles.map((img) => img.getAttribute('loading'))).toEqual([null, null, null, 'lazy'])
    expect(tiles.every((img) => img.getAttribute('alt') === '')).toBe(true)
    expect(renderWithProviders(<PageSections sections={[section('empty', 'gallery', { settings: { images: [] } })]} />).container).toBeEmptyDOMElement()
  })

  it('video: draws the poster and lets the visitor activate an embed by keyboard without an observer', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    try {
      const { container } = renderWithProviders(<PageSections sections={[
        section('v', 'video', { settings: { url: 'https://youtu.be/M7lc1UVf-VE', poster: 'https://assets.example/kitchen.jpg' }, text: { title: 'Meet the kitchen' } })
      ]}
      />)
      const button = screen.getByRole('button', { name: 'Load video' })
      expect(screen.getByRole('heading', { level: 2, name: 'Meet the kitchen' })).toBeInTheDocument()
      expect(container.querySelector('img')).toHaveAttribute('src', 'https://assets.example/kitchen.jpg')
      expect(container.querySelector('iframe')).toBeNull()
      fireEvent.click(button)
      const frame = container.querySelector('iframe')
      expect(frame).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE')
      expect(frame).toHaveAttribute('loading', 'lazy')
      expect(frame).toHaveAttribute('title', 'Meet the kitchen')
      expect(container.querySelector('img')).toBeInTheDocument()
      fireEvent.load(frame)
      expect(frame).toHaveFocus()
      expect(container.querySelector('img')).toBeNull()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('video: loads a visible embed and disconnects its observer', () => {
    let observe
    const disconnect = vi.fn()
    vi.stubGlobal('IntersectionObserver', function (callback) {
      observe = callback
      this.observe = vi.fn()
      this.disconnect = disconnect
    })
    try {
      const { container } = renderWithProviders(<PageSections sections={[
        section('v', 'video', { settings: { url: 'https://vimeo.com/76979871' } })
      ]}
      />)
      act(() => observe([{ isIntersecting: false }]))
      expect(container.querySelector('iframe')).toBeNull()
      act(() => observe([{ isIntersecting: true }]))
      const frame = container.querySelector('iframe')
      expect(frame).toHaveAttribute('src', 'https://player.vimeo.com/video/76979871')
      expect(frame).toHaveAttribute('title', 'Video')
      expect(disconnect).toHaveBeenCalledOnce()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('video: a direct file is native and a bad provider URL or poster is ignored', () => {
    const { container } = renderWithProviders(<PageSections sections={[
      section('bad', 'video', { settings: { url: 'https://youtu.be.example/M7lc1UVf-VE' }, text: { title: 'Invalid' } }),
      section('v', 'video', { settings: { url: 'https://assets.example/clip.mp4', poster: 'javascript:alert(1)' } })
    ]}
    />)
    expect(ids(container)).toEqual(['page-section-v'])
    const video = container.querySelector('video')
    expect(video).toHaveAttribute('src', 'https://assets.example/clip.mp4')
    expect(video).toHaveAttribute('preload', 'none')
    expect(video).toHaveAttribute('controls')
    expect(video).toHaveAttribute('playsinline')
    expect(video).not.toHaveAttribute('poster')
    expect(container.querySelector('iframe')).toBeNull()
  })

  it('order_cta: a title and one link to the menu (/order on a Full Website); a label of its own, else the fallback', () => {
    const theme = themeWithValues((values) => { values.site.experience = 'full_website'; return values })
    const { unmount } = renderWithProviders(<PageSections sections={[section('o', 'order_cta', { text: { title: 'Hungry?', label: 'Pedir ahora' } })]} />, { theme })
    expect(screen.getByRole('heading', { level: 2, name: 'Hungry?' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Pedir ahora' })).toHaveAttribute('href', '/order')
    unmount()
    renderWithProviders(<PageSections sections={[section('o', 'order_cta')]} />, { theme })
    expect(screen.getByRole('link', { name: 'Order now' })).toHaveAttribute('href', '/order')
    expect(screen.queryByRole('heading')).toBeNull()
  })

  it('app_cta: a link to /app, with the fallback label', () => {
    renderWithProviders(<PageSections sections={[section('a', 'app_cta', { text: { title: 'On your phone' } })]} />)
    expect(screen.getByRole('link', { name: 'Get the app' })).toHaveAttribute('href', '/app')
    expect(screen.getByRole('heading', { level: 2, name: 'On your phone' })).toBeInTheDocument()
  })

  it('html: the saved fragment goes in as it is', () => {
    const { container } = renderWithProviders(<PageSections sections={[section('h', 'html', { text: { html: '<p class="x">Hello <b>world</b></p>' } }), section('empty', 'html', { text: { html: '  ' } })]} />)
    expect(container.querySelector('#page-section-h p.x b')).toHaveTextContent('world')
    expect(ids(container)).toEqual(['page-section-h'])
  })
})
