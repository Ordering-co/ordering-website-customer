// The read of a custom page (`/page/:slug` of a Full Website, docs/FULL_WEBSITE.md): GET site_content/pages/{slug}. Pure
// (no React, no window): the browser hook (useCustomPage) and the Cloudflare Worker (worker/pageSsr.js) share it.
// The API answers by the site its domain resolves to; a page that does not exist, or is not published, is a 404.

const CUSTOM_PAGE_TIMEOUT_MS = 10000

export const pageReadPath = (slug) => `site_content/pages/${encodeURIComponent(slug)}`

/** Thrown for a read that failed (anything but a page or a 404): the caller keeps what it had and may retry. */
export class CustomPageReadError extends Error {}

/**
 * The page of an answer, or null when the page does not exist (404). `result` is the public page: `{ id, site_id, slug,
 * name, enabled, public, seo_title, seo_description, seo_image, sections }`. Throws CustomPageReadError for any other failure.
 */
export const customPageOf = (status, body) => {
  if (status === 404) return null
  const result = body?.result
  if (status < 200 || status >= 300 || !body || body.error || !result || typeof result !== 'object' || Array.isArray(result)) {
    throw new CustomPageReadError(`custom page: HTTP ${status}`)
  }
  return { ...result, sections: Array.isArray(result.sections) ? result.sections : [] }
}

/** The page `slug` through `ordering` (`{ root, appId, appInternalName }`): the page, or null when it does not exist. */
export const readCustomPage = async (ordering, slug, fetchImpl = fetch) => {
  const headers = { 'Content-Type': 'application/json', 'X-App-X': ordering?.appId, 'X-INTERNAL-PRODUCT-X': ordering?.appInternalName }
  Object.keys(headers).forEach((name) => headers[name] === undefined && delete headers[name])
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), CUSTOM_PAGE_TIMEOUT_MS)
  try {
    const response = await fetchImpl(`${ordering.root}/${pageReadPath(slug)}`, { method: 'GET', headers, signal: controller.signal })
    const body = response.status === 404 ? null : await response.json().catch(() => null)
    return customPageOf(response.status, body)
  } finally {
    clearTimeout(timeout)
  }
}

const text = (value) => (typeof value === 'string' ? value.trim() : '')

/**
 * The title of the document: the page's `seo_title` as it is, else its name after the site's (the pattern of every page
 * of the site: "<site> - <page>"). The Worker and the client say the same.
 */
export const customPageTitle = (page, siteName) => text(page?.seo_title) || [text(siteName), text(page?.name)].filter(Boolean).join(' - ')
