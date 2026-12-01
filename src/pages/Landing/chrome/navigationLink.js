import React from 'react'
import { navigationHref } from '~/utils/siteNavigation'
import { Button } from '~ui/src/design-system/components/Button'
import { goTo, jumpTo } from './navigate'

/** The id the marketing page gives the section a `section` link points at. */
export const sectionId = (link) => `landing-${String(link.target).replace(/[^\w-]/g, '')}`

/**
 * What the `<a>` of a link of the site's navigation takes (`href`, and `onClick` or `target` and `rel`), or null when the link
 * goes nowhere. A page, `/order` and a system route navigate inside the app; an external URL opens in a new tab; a
 * section scrolls when the visitor is on the marketing page and is a plain link (a page load that lands on it) from any other.
 * @param {{ type: string, target: string }} link
 * @param {{ history: object, menu: string, onSection?: (id: string) => Function }} context `onSection`: the click handler of a section link (the sheet closes first)
 */
export const linkProps = (link, { history, menu, onSection = jumpTo }) => {
  const href = navigationHref(link, { menuPath: menu })
  if (!href) return null
  if (link.type === 'external') return { href, target: '_blank', rel: 'noopener noreferrer' }
  if (link.type === 'section') {
    const scroll = onSection(sectionId(link))
    return { href, onClick: (event) => { if (history.location.pathname === '/') scroll(event) } }
  }
  return { href, onClick: goTo(history, href) }
}

/** A button that is the link of the navigation (`props`: `linkProps`); the other props are the button's. */
export const NavLink = ({ props: { onClick, ...anchor }, children, ...button }) => (
  <Button nativeButton={false} render={<a {...anchor} />} onClick={onClick} {...button}>{children}</Button>
)
