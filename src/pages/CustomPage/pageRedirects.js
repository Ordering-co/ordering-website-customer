// The redirects of a site's Pages: `GET site_content/navigation` answers `redirects: [{ from, to }]`, page slugs. A page that is
// turned off and whose content moved to another one gives its `from` address to the `to` page. The API publishes only the pairs whose
// destination is visible and whose origin is off. Apart from the entry (it lives with CustomPage): the Worker (301) and the client
// (`history.replace`, PageRedirect) both ask it, so they agree. Pure.

// the slugs the API accepts: lowercase letters, numbers and hyphens
const SLUG = /^[a-z0-9-]+$/

/** The slug `slug` redirects to, or null: no `redirects` (an API without them) or not a list, no pair for it, or a pair that is not a slug. */
export const redirectSlugOf = (navigation, slug) => {
  const list = navigation?.redirects
  if (!Array.isArray(list)) return null
  const pair = list.find((item) => item && typeof item === 'object' && item.from === slug)
  return typeof pair?.to === 'string' && SLUG.test(pair.to) && pair.to !== slug ? pair.to : null
}

/**
 * The address `/page/<slug>` redirects to, or null when it does not: the route of its own when the destination is one of the five (`/locations`,
 * `/catering`, `/contact`, `/our-story`, `/franchising`) and the site has it, else `/page/<to>`.
 * @param {(slug: string) => string|null} ownPath the address of its own that the site gives a page slug, or null (client: ownPathOf; Worker: pageRouteOf)
 */
export const pageRedirectPath = (navigation, slug, ownPath) => {
  const to = redirectSlugOf(navigation, slug)
  return to ? ownPath(to) || `/page/${encodeURIComponent(to)}` : null
}
