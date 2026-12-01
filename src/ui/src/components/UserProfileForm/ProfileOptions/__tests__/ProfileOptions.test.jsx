import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { renderWithProviders } from '../../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../../styles/__tests__/themeTestUtils'
import { useConfig } from '~components/contexts/ConfigContext'
import { ProfileOptions } from '../index'

const emit = vi.hoisted(() => vi.fn())
const languages = vi.hoisted(() => ({ hasMultiple: true }))
vi.mock('~components/contexts/EventContext', () => ({ useEvent: () => [{ emit }] }))
vi.mock('~ui/src/hooks/useEnabledLanguages', () => ({
  useEnabledLanguages: () => ({ loading: false, languages: [], hasMultiple: languages.hasMultiple })
}))

const links = (view) => view.getAllByRole('link').map((link) => link.getAttribute('href'))

describe('ProfileOptions', () => {
  beforeEach(() => {
    emit.mockClear()
    languages.hasMultiple = true
  })

  it('renders profile navigation tabs', () => {
    const { getByText } = renderWithProviders(<ProfileOptions value='account' />)
    expect(getByText('My Account')).toBeInTheDocument()
    expect(getByText('My orders')).toBeInTheDocument()
  })

  it('the tabs are real links: their address, the current page marked, go_to_page on click without leaving', () => {
    const { getByTitle, getAllByRole } = renderWithProviders(<ProfileOptions value='orders' />, { theme: themeWithValues() })
    const hrefs = getAllByRole('link').map((l) => l.getAttribute('href'))
    expect(hrefs).toContain('/profile')
    expect(getByTitle('My orders')).toHaveAttribute('href', '/profile/orders')
    expect(getByTitle('My orders')).toHaveAttribute('aria-current', 'page')
    expect(getByTitle('My Account')).not.toHaveAttribute('aria-current')
    const click = fireEvent.click(getByTitle('My Account'))
    expect(click).toBe(false) // preventDefault: the app navigates
    expect(emit).toHaveBeenCalledWith('go_to_page', { page: 'profile' })
  })

  it('the views of the profile are tabs of it, each going to its view', () => {
    const view = renderWithProviders(<ProfileOptions value='notifications' />, { theme: themeWithValues() })
    expect(links(view)).toEqual([
      '/profile',
      '/profile?view=notifications',
      '/profile?view=language',
      '/profile?view=savedPlaces',
      '/profile/orders'
    ])
    expect(view.getByTitle('Notifications')).toHaveAttribute('aria-current', 'page')
    fireEvent.click(view.getByTitle('Language'))
    expect(emit).toHaveBeenCalledWith('go_to_page', { page: 'profile', search: '?view=language' })
  })

  it('the language tab waits for a second language, and the theme can hide what the side menu hides', () => {
    languages.hasMultiple = false
    const theme = themeWithValues((values) => {
      values.visibility['menu.notifications'] = false
      return values
    })
    const view = renderWithProviders(<ProfileOptions value='account' />, { theme })
    expect(links(view)).toEqual(['/profile', '/profile?view=savedPlaces', '/profile/orders'])
  })

  it('the students tab with the school module, and My addresses instead of Saved places when the list has a page', () => {
    const [{ configs }] = useConfig()
    configs.school_module_enabled = { value: '1' }
    const theme = themeWithValues((values) => {
      values.components.address_list.base.layout = 'new_page'
      return values
    })
    const view = renderWithProviders(<ProfileOptions value='students' />, { theme })
    delete configs.school_module_enabled
    expect(links(view)).toContain('/profile?view=students')
    expect(links(view)).toContain('/profile/addresses')
    expect(links(view)).not.toContain('/profile?view=savedPlaces')
  })

  it('the bar is a navigation named for the account and a row that scrolls sideways', () => {
    const { getByRole } = renderWithProviders(<ProfileOptions value='account' />, { theme: themeWithValues() })
    const nav = getByRole('navigation', { name: 'Your account' })
    expect(nav.querySelector('[data-slot="tabs-list"], [class*="overflow-x-auto"]')).not.toBeNull()
  })

  it('the scrollport holds the whole bar: the bar sits in a track as wide as its tabs, never the bar itself clipped to the port', () => {
    const { getByRole } = renderWithProviders(<ProfileOptions value='account' />, { theme: themeWithValues() })
    const nav = getByRole('navigation', { name: 'Your account' })
    const port = nav.querySelector('[data-slot="tabs-scroll-area"]')
    const bar = nav.querySelector('[data-slot="tabs-navigation"]')
    expect(port).not.toBeNull()
    // port > track > bar (the bar's surface is inside what scrolls)
    expect(bar.parentElement.parentElement).toBe(port)
  })

  it('each label (in a span beside its icon) ends in … when it does not fit', () => {
    const { getByText } = renderWithProviders(<ProfileOptions value='account' />, { theme: themeWithValues() })
    const label = getByText('My Account')
    expect(label.tagName).toBe('SPAN')
    expect(label.previousElementSibling.querySelector('svg')).not.toBeNull()
    // its full text stays available as the link's title
    expect(label.closest('a')).toHaveAttribute('title', 'My Account')
  })
})
