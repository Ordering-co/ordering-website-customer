import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { franchiseFetch, franchiseStores } from '../../Landing/__tests__/landingFixtures'
import { resetStoreLandingCache } from '../../Landing/useStoreLanding'
import { FranchisingPage } from '../Franchising'
import { splitSteps } from '../text'

vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../Landing/__tests__/landingFixtures')
  return { useApi: () => [api] }
})
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [{ configs: {} }] }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [{}, {}] }))
// the home's design (its own header and footer) is not what this page tests: its chunk would load after the test ends
vi.mock('../../Landing/templates', () => ({ useLandingSections: () => ({ sections: undefined, ready: true }) }))

const answer = (result, status = 200) => ({ ok: status < 300, status, json: async () => ({ error: status >= 300, result }) })

let page = null
const setup = (stores) => {
  const read = franchiseFetch(stores ? { stores } : {})
  global.fetch = vi.fn(async (url) => {
    const path = String(url).split('?')[0]
    if (path.endsWith('/site_content/pages/franchising')) return page ? answer(page) : answer(['not found'], 404)
    if (path.endsWith('/categories')) return answer([])
    return read(url)
  })
}

const theme = themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, franchise_slug: '7', name: 'Lupita Group', brand: { ...values.site.brand, story: 'Family owned since 1987.' } }
  values.components.landing.base.franchise_home = 'editorial'
  return values
})
const render = () => renderWithProviders(<FranchisingPage />, { theme, initialEntries: ['/franchising'] })
const rich = (id, order, title, body = '') => ({ id, type: 'rich_text', order, visible: true, settings: {}, text: { title, body } })

beforeEach(() => {
  resetStoreLandingCache()
  page = null
  setup()
})

describe('splitSteps', () => {
  it('takes the numbered rich texts as the process, where the first one is', () => {
    const { before, steps, after } = splitSteps([rich('why', 1, 'Why us'), rich('b', 2, '2) Intro call'), rich('a', 3, '1. Send your inquiry'), rich('req', 4, 'What it takes'), rich('y', 5, '1955 · Start')])
    expect(before.map((section) => section.id)).toEqual(['why'])
    expect(steps.map((step) => step.title)).toEqual(['Send your inquiry', 'Intro call'])
    expect(after.map((section) => section.id)).toEqual(['req', 'y'])
  })
})

describe('FranchisingPage', () => {
  it('shows only what the project knows without a "franchising" page: figures, markets and the way to contact', async () => {
    render()
    await waitFor(() => expect(document.querySelector('[data-franchising-markets]')).not.toBeNull())
    const main = screen.getByRole('main')
    const figures = main.querySelector('[data-inner-figures]')
    expect(within(figures).getByText('1987')).toBeInTheDocument()
    expect(within(figures).getByText('3')).toBeInTheDocument()
    expect(within(main).getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', '/contact')
    expect(within(main).queryByRole('link', { name: 'Start your application' })).toBeNull()
    expect(within(main).queryByRole('heading', { name: 'How it works' })).toBeNull()
    expect(main.querySelector('form, [data-page-section]')).toBeNull()
    expect(main.querySelectorAll('[data-location-map] .dot')).toHaveLength(3)
    expect(main.textContent).not.toMatch(/Example|To be confirmed|Selected/)
  })

  it('counts the stores by county when their addresses are of the counties it knows', async () => {
    setup(franchiseStores.map((store, at) => ({ ...store, address: ['1 A St, Troy, MI 48083, USA', '2 B St, Warren, MI 48089, USA', '3 C St, Lapeer, MI 48446, USA'][at] })))
    render()
    expect(await screen.findByText('3 stores today: 1 in Macomb County, 1 in Oakland County, and 1 in Lapeer.')).toBeInTheDocument()
  })

  it('names no city for the stores elsewhere when one of them says none', async () => {
    setup(franchiseStores.map((store, at) => ({ ...store, address: ['1 A St, Troy, MI 48083, USA', '2 B St, Columbus, OH 43004, USA', ''][at] })))
    render()
    expect(await screen.findByText('3 stores today: 1 in Oakland County and 2 elsewhere.')).toBeInTheDocument()
  })

  it('paints the page\'s process and form, with the ways to reach them', async () => {
    page = {
      slug: 'franchising',
      sections: [
        rich('why', 1, 'Why us', 'A name people know.'),
        rich('s1', 2, '1. Send your inquiry', 'Tell us about you.'),
        { id: 'f', type: 'form', order: 3, visible: true, settings: { form_type: 'contact' }, text: {} }
      ]
    }
    render()
    expect(await screen.findByRole('link', { name: 'Start your application' })).toHaveAttribute('href', '#franchising-apply')
    expect(screen.getByRole('link', { name: 'How it works' })).toHaveAttribute('href', '#franchising-process')
    expect(screen.getByRole('heading', { name: 'Send your inquiry' })).toBeInTheDocument()
    expect(document.querySelector('#franchising-apply [data-page-section="form"]')).not.toBeNull()
    expect(screen.getByRole('heading', { name: 'Why us' })).toBeInTheDocument()
  })
})
