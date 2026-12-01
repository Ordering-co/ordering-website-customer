import React from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, waitFor, within } from '@testing-library/react'
import { useLocation } from 'react-router-dom'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { Cms } from '../index'

// a content page in its two designs over the submodule's real CmsContent controller and the real theme; only the
// API's answer (the page and the list of pages the footer is read from) and the width of the window are the test's.

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))

const world = vi.hoisted(() => ({ width: 1280, answer: null }))
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: world.width, height: 800 }) }))
vi.mock('~components/contexts/ApiContext', () => {
  const tuple = [{ pages: (slug) => ({ get: () => world.answer(slug) }) }]
  return { useApi: () => tuple }
})

const reading = () => themeWithValues((values) => {
  values.components.cms_page = { base: { template: 'reading' } }
  return values
})
const documentTheme = () => themeWithValues((values) => {
  values.components.cms_page = { base: { template: 'document' } }
  return values
})

const THREE = '<h2>Scope</h2><p>First.</p><h2>Payment</h2><p>Second.</p><h3>Refunds</h3><p>Third.</p>'
const FOOTER = '<a href="/pages/terms">Terms</a> <a href="/pages/privacy">Privacy policy</a> <a href="https://elsewhere.test/x">Elsewhere</a> <a href="/pages/privacy">Privacy again</a>'

const serve = ({ page, missing = false, footer = FOOTER } = {}) => {
  world.answer = (slug) => {
    if (slug === undefined) return Promise.resolve({ content: { error: false, result: [{ slug: 'footer', enabled: true, body: footer }] } })
    if (missing) return Promise.resolve({ content: { error: true, result: ['Not found'] } })
    return Promise.resolve({ content: { error: false, result: { slug, name: 'Terms', updated_at: '2024-05-20 12:00:00', seo_title: null, seo_description: null, body: '', ...page } } })
  }
}

const Where = () => <output data-testid='where'>{useLocation().pathname}</output>
const open = (theme, props = {}) => renderWithProviders(<><Cms pageSlug='terms' handleCmsRedirect={vi.fn()} {...props} /><Where /></>, { theme, initialEntries: ['/pages/terms'] })

beforeAll(() => whenLoaded())
beforeEach(() => {
  world.width = 1280
  serve({ page: { body: THREE } })
})

describe('content page: the reading design', () => {
  it('a skeleton while the page arrives, then its title and date', async () => {
    const { container, findByRole, getAllByTestId } = open(reading())
    expect(container.querySelector('#cms')).toBeTruthy()
    expect(getAllByTestId('skeleton').length).toBeGreaterThan(0)
    const title = await findByRole('heading', { level: 1, name: 'Terms' })
    expect(title).toBeVisible()
    expect(container.querySelector('[data-doc-template="reading"]')).toBeTruthy()
    expect(container.textContent).toMatch(/Updated on May 2[01], 2024/)
  })

  it('its date shows when the SDK gives it as a Date (the Page model of the SDK does), not only as the API\'s text', async () => {
    serve({ page: { body: THREE, updated_at: new Date(2024, 4, 20, 12, 0, 0) } })
    const { container, findByRole } = open(reading())
    await findByRole('heading', { level: 1, name: 'Terms' })
    expect(container.textContent).toContain('Updated on May 20, 2024')
  })

  it('a page the SDK gives the epoch (it has no date: new Date(null)) shows no date', async () => {
    serve({ page: { body: THREE, updated_at: new Date(null) } })
    const { container, findByRole } = open(reading())
    await findByRole('heading', { level: 1, name: 'Terms' })
    expect(container.textContent).not.toMatch(/Updated on/)
  })

  it('its title is the only h1 even when the HTML has one, and a first heading that repeats the title is not drawn twice', async () => {
    serve({ page: { body: '<h1>Terms</h1><p>Text</p><h1>Other</h1>' } })
    const { findAllByRole, queryAllByText } = open(reading())
    const h1s = await findAllByRole('heading', { level: 1 })
    expect(h1s).toHaveLength(1)
    expect(h1s[0]).toHaveTextContent('Terms')
    expect(queryAllByText('Terms')).toHaveLength(1)
    expect((await findAllByRole('heading', { level: 2 }))[0]).toHaveTextContent('Other')
  })

  it('without update date there is no date line, and no reading time ever', async () => {
    serve({ page: { body: THREE, updated_at: null } })
    const { findByRole, container } = open(reading())
    await findByRole('heading', { level: 1, name: 'Terms' })
    expect(container.textContent).not.toMatch(/Updated on|min read/)
    expect(container.querySelector('nav')).toBeNull()
  })

  it('the owner\'s style does not reach the page: no <style>, no inline style, no classes, no scripts; structure and links stay', async () => {
    serve({
      page: {
        body: '<style>body{background:#000}</style><div class="container" style="color:red"><p style="font-family:Georgia">Hi <strong>you</strong> <a class="x" style="color:blue" href="https://example.com">link</a></p><script>window.hacked = 1</script><img src="x.png" onerror="window.hacked = 2"></div>'
      }
    })
    const { findByRole, container } = open(reading())
    await findByRole('heading', { level: 1, name: 'Terms' })
    const body = container.querySelector('[data-doc-section="content-page-body"]')
    expect(body.querySelector('style, script, [style], [class], [onerror]')).toBeNull()
    expect(within(body).getByRole('link', { name: 'link' })).toHaveAttribute('href', 'https://example.com')
    expect(body.querySelector('strong')).toHaveTextContent('you')
    expect(window.hacked).toBeUndefined()
  })

  it('a table scrolls in its own box that the keyboard reaches; images and frames are fluid', async () => {
    serve({ page: { body: '<table><tbody><tr><td>A</td></tr></tbody></table><img src="https://example.com/a.png" alt="A"><iframe src="https://www.youtube.com/embed/x" title="Video"></iframe>' } })
    const { findByRole, container } = open(reading())
    const region = await findByRole('region', { name: 'Table' })
    expect(region).toHaveAttribute('tabindex', '0')
    expect(region.querySelector('table')).toBeTruthy()
    const css = cssFor(container.querySelector('[data-doc-section="content-page-body"]')).replace(/\s+/g, ' ')
    expect(css).toMatch(/ video ?\{ ?max-width: ?100%; ?height: ?auto;/)
    expect(css).toMatch(/ iframe ?\{[^}]*width: ?100%;[^}]*aspect-ratio: ?16 ?\/ ?9;/)
    expect(css).toMatch(/\.cms-table ?\{ ?overflow-x: ?auto;/)
  })

  it('reads in a column of about 70 characters, and its blocks are lg apart', async () => {
    const theme = reading()
    const { lg } = theme.values.tokens.space
    const { findByRole, container } = open(theme)
    await findByRole('heading', { level: 1, name: 'Terms' })
    const css = cssFor(container.querySelector('article')).replace(/\s+/g, ' ')
    expect(css).toMatch(/max-width: ?min\(100%, ?60ch\)/)
    const body = cssFor(container.querySelector('[data-doc-section="content-page-body"]')).replace(/\s+/g, ' ')
    expect(body).toMatch(new RegExp(` figure ?\\{ ?margin-block: ?${lg}px;`))
  })

  it('a page that does not exist says so, with the list of pages and the home page as ways out', async () => {
    serve({ missing: true })
    const handleCmsRedirect = vi.fn()
    const { findByRole, getByRole, getByTestId } = open(reading(), { handleCmsRedirect })
    expect(await findByRole('heading', { level: 1, name: 'This page does not exist' })).toBeVisible()
    fireEvent.click(getByRole('button', { name: 'See all pages' }))
    expect(handleCmsRedirect).toHaveBeenCalledTimes(1)
    fireEvent.click(getByRole('button', { name: 'Go to home' }))
    expect(getByTestId('where').textContent).toBe('/')
  })
})

describe('content page: the document design', () => {
  it('is the design of a theme that says nothing, with a breadcrumb, title, date and minutes to read', async () => {
    const words = Array.from({ length: 450 }, () => 'word').join(' ')
    serve({ page: { body: `${THREE}<p>${words}</p>` } })
    const { findByRole, container, getByRole } = open(themeWithValues())
    await findByRole('heading', { level: 1, name: 'Terms' })
    expect(container.querySelector('[data-doc-template="document"]')).toBeTruthy()
    const crumbs = getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(crumbs).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/')
    expect(within(crumbs).getByRole('link', { name: 'Pages' })).toHaveAttribute('href', '/pages')
    expect(crumbs.querySelector('[aria-current="page"]')).toHaveTextContent('Terms')
    expect(container.textContent).toMatch(/Updated on May 2[01], 2024/)
    expect(container.textContent).toContain('2 min read')
  })

  it('shows an index of its sections from three, beside the text, each one an anchor to its heading', async () => {
    const { findByRole, getByRole, container } = open(documentTheme())
    await findByRole('heading', { level: 1, name: 'Terms' })
    const index = getByRole('navigation', { name: 'On this page' })
    const links = within(index).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Scope', 'Payment', 'Refunds'])
    links.forEach((link) => {
      const heading = container.querySelector(link.getAttribute('href'))
      expect(heading.textContent).toBe(link.textContent)
      expect(heading).toHaveAttribute('tabindex', '-1')
    })
    // the deeper section is one step in
    expect(links[2].closest('li')).toHaveAttribute('data-depth', '1')
    expect(container.querySelector('button[aria-expanded]')).toBeNull()
  })

  it('with fewer than three sections it is the reading page with the breadcrumb and the way out', async () => {
    serve({ page: { body: '<h2>One</h2><p>a</p><h2>Two</h2><p>b</p>' } })
    const { findByRole, queryByRole, getByRole } = open(documentTheme())
    await findByRole('heading', { level: 1, name: 'Terms' })
    expect(queryByRole('navigation', { name: 'On this page' })).toBeNull()
    expect(getByRole('navigation', { name: 'Breadcrumb' })).toBeVisible()
    expect(getByRole('link', { name: 'Go to help' })).toHaveAttribute('href', '/help')
  })

  it('marks the section being read as the page scrolls, and a click on the index goes there and marks it', async () => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 5000 })
    const { findByRole, getByRole } = open(documentTheme())
    await findByRole('heading', { level: 1, name: 'Terms' })
    const tops = { Scope: -300, Payment: 80, Refunds: 900 }
    ;['Scope', 'Payment', 'Refunds'].forEach((name) => {
      const heading = getByRole('heading', { name, level: name === 'Refunds' ? 3 : 2 })
      vi.spyOn(heading, 'getBoundingClientRect').mockReturnValue({ top: tops[name] })
    })
    act(() => { fireEvent.scroll(window) })
    const index = getByRole('navigation', { name: 'On this page' })
    await waitFor(() => expect(within(index).getByRole('link', { name: 'Payment' })).toHaveAttribute('aria-current', 'location'))
    expect(within(index).getByRole('link', { name: 'Scope' })).not.toHaveAttribute('aria-current')

    const target = getByRole('heading', { name: 'Refunds' })
    target.scrollIntoView = vi.fn()
    fireEvent.click(within(index).getByRole('link', { name: 'Refunds' }))
    expect(target.scrollIntoView).toHaveBeenCalled()
    expect(target).toHaveFocus()
    expect(within(index).getByRole('link', { name: 'Refunds' })).toHaveAttribute('aria-current', 'location')
  })

  describe('on a phone', () => {
    beforeEach(() => { world.width = 390 })

    it('folds the index under the title behind a button that says how many sections; Esc closes it and gives the focus back', async () => {
      const { findByRole, getByRole, queryByRole } = open(documentTheme())
      const button = await findByRole('button', { name: /On this page · 3 sections/ })
      expect(button).toHaveAttribute('aria-expanded', 'false')
      expect(queryByRole('navigation', { name: 'On this page' })).toBeNull()
      fireEvent.click(button)
      expect(button).toHaveAttribute('aria-expanded', 'true')
      const index = getByRole('navigation', { name: 'On this page' })
      expect(within(index).getAllByRole('link')).toHaveLength(3)
      fireEvent.keyDown(within(index).getAllByRole('link')[0], { key: 'Escape' })
      expect(button).toHaveAttribute('aria-expanded', 'false')
      expect(button).toHaveFocus()
    })

    it('choosing a section closes the index', async () => {
      const { findByRole, getByRole } = open(documentTheme())
      const button = await findByRole('button', { name: /On this page/ })
      fireEvent.click(button)
      fireEvent.click(within(getByRole('navigation', { name: 'On this page' })).getByRole('link', { name: 'Payment' }))
      expect(button).toHaveAttribute('aria-expanded', 'false')
    })

    it('"Top" appears after a screen of scrolling and takes the reader back to the title', async () => {
      window.scrollTo = vi.fn()
      const { findByRole, queryByRole, getByRole } = open(documentTheme())
      await findByRole('heading', { level: 1, name: 'Terms' })
      expect(queryByRole('button', { name: 'Top' })).toBeNull()
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 2000 })
      act(() => { fireEvent.scroll(window) })
      const top = await findByRole('button', { name: 'Top' })
      fireEvent.click(top)
      expect(window.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }))
      expect(getByRole('heading', { level: 1, name: 'Terms' })).toHaveFocus()
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 })
    })
  })

  it('ends with the way to the help and the other pages the footer links to, not the one being read nor anything else', async () => {
    const { findByRole, getByRole } = open(documentTheme())
    const end = await findByRole('heading', { level: 2, name: 'Still have a question?' })
    expect(end).toBeVisible()
    expect(getByRole('link', { name: 'Go to help' })).toHaveAttribute('href', '/help')
    const others = await findByRole('navigation', { name: 'Other pages' })
    expect(within(others).getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([['Privacy policy', '/pages/privacy']])
  })

  it('ends without the list of other pages when the footer links to none', async () => {
    serve({ page: { body: THREE }, footer: '<p>Copyright</p>' })
    const { findByRole, queryByRole } = open(documentTheme())
    await findByRole('heading', { level: 2, name: 'Still have a question?' })
    expect(queryByRole('navigation', { name: 'Other pages' })).toBeNull()
  })

  it('a page that does not exist keeps the breadcrumb, says so and offers the other pages and the list of all', async () => {
    serve({ missing: true })
    const handleCmsRedirect = vi.fn()
    const { findByRole, getByRole } = open(documentTheme(), { handleCmsRedirect, pageSlug: 'gone' })
    expect(await findByRole('heading', { level: 1, name: 'This page does not exist' })).toBeVisible()
    expect(getByRole('navigation', { name: 'Breadcrumb' })).toBeVisible()
    const maybe = await findByRole('navigation', { name: 'You may be looking for:' })
    expect(within(maybe).getAllByRole('link').map((link) => link.textContent)).toEqual(['Terms', 'Privacy policy'])
    fireEvent.click(getByRole('button', { name: 'See all pages' }))
    expect(handleCmsRedirect).toHaveBeenCalledTimes(1)
  })

  it('a skeleton with the shape of the page while it loads', () => {
    const { getAllByTestId, container } = open(documentTheme())
    expect(getAllByTestId('skeleton').length).toBeGreaterThan(0)
    expect(container.querySelector('[aria-busy="true"] [role="status"]')).toHaveTextContent('Loading')
  })
})
