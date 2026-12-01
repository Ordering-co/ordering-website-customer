import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { franchiseFetch, franchiseStores } from '../../Landing/__tests__/landingFixtures'
import { resetStoreLandingCache } from '../../Landing/useStoreLanding'
import { InnerPage } from '../index'
import { OurStoryPage } from '../OurStory'
import { foundedYear, splitMilestones } from '../text'

vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../Landing/__tests__/landingFixtures')
  return { useApi: () => [api] }
})
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [{ configs: {} }] }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [{}, {}] }))

const answer = (result, status = 200) => ({ ok: status < 300, status, json: async () => ({ error: status >= 300, result }) })

let page = null
const setup = () => {
  const read = franchiseFetch()
  global.fetch = vi.fn(async (url) => {
    const path = String(url).split('?')[0]
    if (path.endsWith('/site_content/pages/our-story')) return page ? answer(page) : answer(['not found'], 404)
    if (path.endsWith('/categories')) return answer([])
    return read(url)
  })
}

const themeWith = (story, home = 'editorial') => themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, franchise_slug: '7', name: 'Lupita Group', brand: { ...values.site.brand, story } }
  values.components.landing.base.franchise_home = home
  return values
})
const render = (story = 'A family shop that began in Detroit in 1955.', home = 'editorial') => renderWithProviders(<OurStoryPage />, { theme: themeWith(story, home), initialEntries: ['/our-story'] })
const timelineYears = () => [...document.querySelectorAll('[data-story-timeline] li b')].map((el) => el.textContent)

beforeEach(() => {
  resetStoreLandingCache()
  page = null
  setup()
})

describe('foundedYear', () => {
  it('takes the year the story gives as its start, in the same sentence, and no other', () => {
    expect(foundedYear('A family-owned chain that began in Detroit in 1955. Since then it grew.')).toBe('1955')
    expect(foundedYear('Est. 1987, family owned')).toBe('1987')
    expect(foundedYear('Fundada en Mérida en 2004.')).toBe('2004')
    expect(foundedYear('Open since we can remember. In 1999 we added a patio.')).toBeNull()
    expect(foundedYear('We serve 2000 pizzas a week at 1955 Main St')).toBeNull()
    expect(foundedYear('')).toBeNull()
    expect(foundedYear('We began in 1955.')).toBe('1955')
  })

  it('gives no year rather than a wrong one', () => {
    for (const story of [
      'We started in the late 1950s with one oven.',
      'Family recipes since the 1920s.',
      'We opened our 50th store in 2019. Born in 1955.',
      'We opened at 2000 Woodward Ave.',
      'Since then we have served over 2000 families.',
      'It all began with $2000 and a borrowed oven.',
      'Our oven has not changed since our 2010 remodel.',
      'It began in a garage in 2001.'
    ]) expect([story, foundedYear(story)]).toEqual([story, null])
  })
})

describe('splitMilestones', () => {
  it('takes the rich texts titled with a year, sorted, and leaves the rest', () => {
    const sections = [
      { id: 'b', type: 'rich_text', text: { title: '1970 · Second shop', body: 'On Main.' } },
      { id: 'x', type: 'rich_text', text: { title: '19__ · The sub', body: '' } },
      { id: 'a', type: 'rich_text', text: { title: '1962 - First delivery' } },
      { id: 'g', type: 'gallery', text: { title: '1980 · Photos' } },
      ...['2000 - 2010: Growth', '1990-1995 · Expansion', '2021-05-01 Opening'].map((title, at) => ({ id: `range${at}`, type: 'rich_text', text: { title } }))
    ]
    const { milestones, rest } = splitMilestones(sections)
    expect(milestones).toEqual([{ id: 'a', year: '1962', title: 'First delivery', text: '' }, { id: 'b', year: '1970', title: 'Second shop', text: 'On Main.' }])
    expect(rest.map((section) => section.id)).toEqual(['x', 'g', 'range0', 'range1', 'range2'])
  })
})

describe('OurStoryPage', () => {
  it('tells the start the story gives and today, with the real figures, and nothing else', async () => {
    render()
    expect(await screen.findByRole('heading', { level: 1, name: 'Since 1955' })).toBeInTheDocument()
    // two entries (the start and today) repeat the hero and the figures: no timeline under three
    await waitFor(() => expect(screen.getByRole('heading', { name: 'By the numbers' })).toBeInTheDocument())
    expect(timelineYears()).toEqual([])
    expect(screen.queryByRole('heading', { name: 'Where it started' })).toBeNull()
    const figures = document.querySelector('[data-inner-figures]')
    expect(within(figures).getByText('1955')).toBeInTheDocument()
    expect(within(figures).getByText('3')).toBeInTheDocument()
    expect(screen.getByRole('main').textContent).not.toMatch(/19__|Example/)
    expect(screen.getByRole('link', { name: 'Find your store' })).toHaveAttribute('href', '/locations')
  })

  it.each(['brand', 'mosaic', 'party_shoppe'])('is the page of a franchise whose home is %s, with the header and footer around it', async (home) => {
    renderWithProviders(<InnerPage path='/our-story' />, { theme: themeWith('A family shop that began in Detroit in 1955.', home), initialEntries: ['/our-story'] })
    expect(await screen.findByRole('heading', { level: 1, name: 'Since 1955' })).toBeInTheDocument()
    // the chosen home's header and footer, not the Editorial ones
    expect(document.querySelector('[data-landing-chrome="header"]')).not.toBeNull()
    expect(document.querySelector('[data-landing-chrome="footer"]')).not.toBeNull()
    expect(screen.queryByText(/Store not found/i)).toBeNull()
  })

  it('adds the dated milestones of the "our-story" page between them, and paints its other sections', async () => {
    page = {
      slug: 'our-story',
      sections: [
        { id: 'm', type: 'rich_text', order: 1, visible: true, settings: {}, text: { title: '1968 · The big sub', body: 'It arrives.' } },
        { id: 'f', type: 'rich_text', order: 2, visible: true, settings: {}, text: { title: 'Our firsts', body: 'The sub.' } }
      ]
    }
    render()
    await waitFor(() => expect(timelineYears()).toEqual(['1955', '1968', 'Today']))
    expect(document.querySelectorAll('[data-page-section="rich_text"]')).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'Our firsts' })).toBeInTheDocument()
  })

  it('does not make a timeline of a lone milestone, with no start and one store', async () => {
    const read = franchiseFetch({ stores: [franchiseStores[0]] })
    page = { slug: 'our-story', sections: [{ id: 'm', type: 'rich_text', order: 1, visible: true, settings: {}, text: { title: '1968 · The big sub', body: '' } }] }
    global.fetch = vi.fn(async (url) => {
      const path = String(url).split('?')[0]
      if (path.endsWith('/site_content/pages/our-story')) return answer(page)
      return path.endsWith('/categories') ? answer([]) : read(url)
    })
    render('Handmade every day.')
    // a lone milestone is no timeline (three entries make one)
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument())
    expect(timelineYears()).toEqual([])
  })

  it('offers to read the stores again when that read fails, with the site\'s story still told', async () => {
    const read = franchiseFetch({ stores: new Error('down') })
    global.fetch = vi.fn(async (url) => String(url).includes('/site_content/') ? answer(['not found'], 404) : read(url))
    render()
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument()
    expect(screen.getByText(/began in Detroit in 1955/)).toBeInTheDocument()
  })

  it('names the page and has no timeline when the story gives no year', async () => {
    render('Handmade every day.')
    expect(await screen.findByText('Handmade every day.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Our story' })).toBeInTheDocument()
    expect(document.querySelector('[data-story-timeline]')).toBeNull()
  })
})
