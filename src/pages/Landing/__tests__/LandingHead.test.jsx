import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
import { Helmet } from 'react-helmet'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { LandingHead } from '../LandingHead'

const read = vi.hoisted(() => ({ business: { data: null }, menu: { data: null } }))
vi.mock('../useStoreLanding', () => ({ useStoreLanding: () => read }))
vi.mock('../useFranchiseStores', () => ({ useFranchiseStores: () => ({ data: null }), useMainStore: () => ({ store: null }) }))

const theme = (seo = {}) => themeWithValues((values) => {
  values.site = { ...values.site, experience: 'full_website', mode: 'single_store', business_slug: 'casa-lupita', name: 'Casa Lupita', seo: { title_template: '', description_template: '', ...seo } }
  return values
})
const tags = () => {
  const state = Helmet.peek()
  return { title: [].concat(state.title).join(''), template: state.titleTemplate, description: state.metaTags.find((meta) => meta.name === 'description')?.content }
}

afterEach(() => {
  read.business = { data: null }
  delete window.__SEO__
})

describe('LandingHead', () => {
  it('the same title the Worker writes, whole, without the site\'s name in front', async () => {
    read.business = { data: { name: 'Casa Lupita', locality: 'Tomball', types: [{ name: 'Mexican food' }] } }
    renderWithProviders(<LandingHead />, { theme: theme() })
    await waitFor(() => expect(document.title).toBe('Best Mexican food in Tomball | Casa Lupita'))
    expect(tags().description).toMatch(/^Order Mexican food online from Casa Lupita/)
  })

  it('the owner\'s templates; on a load of `/`, the Worker\'s tags hold while the store is read', async () => {
    window.__SEO__ = { pathname: window.location.pathname, title: 'From the Worker', description: 'Worker description.' }
    const first = renderWithProviders(<LandingHead />, { theme: theme() })
    await waitFor(() => expect(document.title).toBe('From the Worker'))
    expect(tags().description).toBe('Worker description.')
    first.unmount()
    renderWithProviders(<LandingHead />, { theme: theme({ title_template: '{name} since 1990' }) })
    await waitFor(() => expect(document.title).toBe('Casa Lupita since 1990'))
  })

  it('without the data of the template: the site\'s name', async () => {
    read.business = { data: { name: 'Casa Lupita' } }
    renderWithProviders(<LandingHead />, { theme: theme() })
    await waitFor(() => expect(document.title).toBe('Casa Lupita'))
  })
})
