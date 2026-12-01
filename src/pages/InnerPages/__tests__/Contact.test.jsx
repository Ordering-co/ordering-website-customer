import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { franchiseFetch } from '../../Landing/__tests__/landingFixtures'
import { resetStoreLandingCache } from '../../Landing/useStoreLanding'
import '../../PageSections'
import { ContactPage } from '../Contact'
import { InnerPageOrPages } from '..'
import { innerPageOf } from '../routes'
import { storeOptions } from '../text'

vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../Landing/__tests__/landingFixtures')
  return { useApi: () => [api] }
})
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [{ configs: {} }] }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [{}, {}] }))

const answer = (result, status = 200) => ({ ok: status < 300, status, json: async () => ({ error: status >= 300, result }) })

let page = null
const setup = (pageStatus = null) => {
  const read = franchiseFetch()
  global.fetch = vi.fn(async (url) => {
    const path = String(url).split('?')[0]
    if (path.endsWith('/site_content/pages/contact')) return pageStatus ? answer(['error'], pageStatus) : page ? answer(page) : answer(['not found'], 404)
    if (path.endsWith('/categories')) return answer([])
    return read(url)
  })
}

const theme = themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, franchise_slug: '7', name: 'Lupita Group' }
  values.components.landing.base.franchise_home = 'editorial'
  return values
})

const render = () => renderWithProviders(<ContactPage />, { theme, initialEntries: ['/contact'] })

beforeEach(() => {
  resetStoreLandingCache()
  window.localStorage.clear()
  page = null
  setup()
})

describe('innerPageOf', () => {
  it('is an inner page of a franchise\'s full website only (elsewhere it may be a store)', () => {
    expect(innerPageOf('/contact', theme, {})).toBe('/contact')
    expect(innerPageOf('/contact/', theme, {})).toBe('/contact')
    expect(innerPageOf('/contact/us', theme, {})).toBeNull()
    expect(innerPageOf('/store/contact', theme, {})).toBeNull()
    const brand = themeWithValues((values) => { values.site = { ...theme.values.site, experience: 'ordering_only' }; return values })
    expect(innerPageOf('/contact', brand, {})).toBeNull()
  })
})

describe('storeOptions', () => {
  it('lists "Brand - Place" stores by their place, the one named after the brand by its city', () => {
    const city = (address) => address
    const stores = [{ id: 1, name: 'Pizzeria', address: 'Troy' }, { id: 2, name: 'Pizzeria - Warren', address: 'Warren' }, { id: 3, name: 'Pizzeria - Canton (1 Main St)', address: 'Canton' }, { id: 4, name: 'Corner - Shop', address: 'Utica' }, { id: 5, name: 'Downtown', address: '' }]
    expect(storeOptions(stores, city).map((option) => option.content)).toEqual(['Canton (1 Main St)', 'Corner - Shop · Utica', 'Downtown', 'Troy', 'Warren'])
  })
})

describe('ContactPage', () => {
  it('shows the main store\'s phone to call, and another store\'s once picked', async () => {
    render()
    const call = await screen.findByRole('region', { name: 'About an order' })
    expect(await within(call).findByRole('link', { name: '(713) 555-0100' })).toHaveAttribute('href', 'tel:7135550100')
    fireEvent.keyDown(within(call).getByRole('combobox', { name: 'Your store' }), { key: 'ArrowDown' })
    // the open list has the focus on the chosen option (Downtown): one down is Katy
    await waitFor(() => expect(document.activeElement).toHaveAttribute('role', 'option'))
    fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' })
    await waitFor(() => expect(screen.getByRole('option', { name: 'Katy' })).toHaveAttribute('data-highlighted'))
    fireEvent.click(screen.getByRole('option', { name: 'Katy' }))
    expect(await within(call).findByRole('link', { name: '(832) 555-0190' })).toHaveAttribute('href', 'tel:8325550190')
    expect(within(call).getByText('9 Katy Fwy, Katy, TX')).toBeInTheDocument()
  })

  it('starts on the store the visitor chose before', async () => {
    window.localStorage.setItem('franchise_store:7', JSON.stringify({ id: 9, slug: 'katy', name: 'Katy' }))
    render()
    expect(await screen.findByRole('link', { name: '(832) 555-0190' })).toBeInTheDocument()
  })

  it('has no form, FAQ or example text without a "contact" custom page', async () => {
    render()
    expect(await screen.findByRole('heading', { name: 'Our main store' })).toBeInTheDocument()
    const main = screen.getByRole('main')
    expect(within(main).queryByRole('heading', { name: 'Send us a message' })).toBeNull()
    expect(main.querySelector('form, [data-page-section]')).toBeNull()
    expect(main.textContent).not.toMatch(/Example/)
    expect(within(main).getByText('3 stores today')).toBeInTheDocument()
    // the fixtures' menu has no trays: no catering way
    expect(within(main).queryByRole('link', { name: 'See catering' })).toBeNull()
  })

  it('offers catering, from its lowest price, when the main store has trays', async () => {
    const read = franchiseFetch({ products: [{ id: 1, name: '24 Pc Party Tray', price: 21, images: 'https://img.test/t.jpg', category_id: 10 }] })
    global.fetch = vi.fn(async (url) => {
      const path = String(url).split('?')[0]
      if (path.endsWith('/site_content/pages/contact')) return answer(['not found'], 404)
      return path.endsWith('/categories') ? answer([{ id: 10, name: 'Party Trays', rank: 1 }]) : read(url)
    })
    render()
    expect(await screen.findByRole('link', { name: 'See catering' })).toHaveAttribute('href', '/catering')
    expect(screen.getByRole('region', { name: 'Catering and party trays' }).textContent).toMatch(/From .*21/)
  })

  it('asks nobody to call when no store has a phone', async () => {
    const read = franchiseFetch({ stores: [{ id: 2, name: 'Downtown', slug: 'downtown', phone: '' }] })
    global.fetch = vi.fn(async (url) => String(url).includes('/site_content/') ? answer(['not found'], 404) : read(url))
    render()
    await waitFor(() => expect(screen.queryByRole('region', { name: 'About an order' })).toBeNull())
    expect(await screen.findByRole('heading', { name: 'Our main store' })).toBeInTheDocument()
  })

  it('puts the custom page\'s form beside its words and the rest under them', async () => {
    page = {
      slug: 'contact',
      name: 'Contact',
      sections: [
        { id: 'f', type: 'form', order: 1, visible: true, settings: { form_type: 'contact' }, text: {} },
        { id: 'q', type: 'faq', order: 2, visible: true, settings: {}, text: { title: 'Quick answers', question_1: 'Open late?', answer_1: 'Some stores.' } },
        { id: 'r', type: 'rich_text', order: 3, visible: true, settings: {}, text: { title: 'Press', body: 'Write to the team.' } }
      ]
    }
    render()
    expect(await screen.findByRole('heading', { name: 'Send us a message' })).toBeInTheDocument()
    expect(document.querySelector('[data-inner-form] [data-page-section="form"]')).not.toBeNull()
    expect(screen.getByRole('heading', { name: 'Press' })).toBeInTheDocument()
    expect(document.querySelector('[data-inner-form] [data-page-section="rich_text"]')).toBeNull()
  })

  it('offers to read the custom page again when the read failed', async () => {
    setup(500)
    render()
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })
})

// implementation notes hotfix: with the real fixed page, a Pages page of the older sections only keeps it and goes under it; one with a new section replaces it
describe('/contact over the site\'s Pages page', () => {
  const rich = { id: 'r', type: 'rich_text', order: 3, visible: true, settings: {}, text: { title: 'Press', body: 'Write to the team.' } }
  const timeline = { id: 't', type: 'timeline', order: 4, visible: true, settings: {}, text: { title: 'Our story', items: [{ year: '1962', title: 'First delivery' }] } }
  const mount = () => renderWithProviders(<InnerPageOrPages path='/contact' />, { theme, initialEntries: ['/contact'] })

  it('a page with a rich_text only: the fixed page with the text under it', async () => {
    page = { slug: 'contact', name: 'Page of contact', sections: [rich] }
    mount()
    expect(await screen.findByRole('region', { name: 'About an order' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Press' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'Page of contact' })).toBeNull()
  })

  it('a page with a timeline: the Pages page in place of the fixed page', async () => {
    page = { slug: 'contact', name: 'Page of contact', sections: [rich, timeline] }
    mount()
    expect(await screen.findByRole('heading', { level: 1, name: 'Page of contact' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'About an order' })).toBeNull()
  })
})
