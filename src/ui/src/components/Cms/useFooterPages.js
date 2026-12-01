import { useEffect, useMemo, useState } from 'react'
import { useTheme } from 'styled-components'
import { useApi } from '~components/contexts/ApiContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { footerHtml } from '~/utils/siteSettings'

/**
 * The pages of the site that its footer links to: `[{ slug, name }]`, from the `/pages/<slug>` links of the footer's
 * HTML, in the order the footer has them, each once (a link to the same page twice, or to anything else, is skipped).
 * `name` is the text of the link.
 */
export const footerPageLinks = (html) => {
  if (typeof html !== 'string' || !html || typeof window === 'undefined' || !window.DOMParser) return []
  const doc = new window.DOMParser().parseFromString(html, 'text/html')
  const pages = new Map()
  doc.querySelectorAll('a[href]').forEach((a) => {
    let slug, origin
    try {
      const url = new URL(a.getAttribute('href'), window.location.origin)
      origin = url.origin
      slug = /^\/pages\/([^/?#]+)\/?$/.exec(url.pathname)?.[1]
      slug = slug && decodeURIComponent(slug)
    } catch (e) {
      return // not a link this can read
    }
    const name = a.textContent.replace(/\s+/g, ' ').trim()
    if (origin === window.location.origin && slug && name && !pages.has(slug)) pages.set(slug, { slug, name })
  })
  return [...pages.values()]
}

/**
 * The other pages a content page offers when it ends or is missing: the ones the site's footer links to, the way the
 * footer chooses its content (the footer page of the language, else the theme's `footer_html`, else the `footer` page).
 * `[]` until the list loads, or when the footer has no link to a page. `except` is the page being read.
 */
export const useFooterPages = (except) => {
  const [ordering] = useApi()
  const [languageState] = useLanguage()
  const theme = useTheme()
  const code = languageState?.language?.code
  const themeFooter = footerHtml(theme)
  const [html, setHtml] = useState('')

  useEffect(() => {
    let alive = true
    const source = {}
    const load = async () => {
      try {
        const { content: { error, result } } = await ordering.pages().get({ cancelToken: source })
        if (!alive || error) return
        const list = Array.isArray(result) ? result : []
        const langPage = code && list.find((page) => page?.slug === `footer_${code}`)
        const footerPage = list.find((page) => page?.slug === 'footer')
        setHtml(
          (langPage?.enabled && langPage?.body) ||
          themeFooter ||
          (footerPage?.body) ||
          ''
        )
      } catch (e) {
        // the footer's links are an extra: without them the page just has no other pages to offer
      }
    }
    load()
    return () => {
      alive = false
      source.cancel?.()
    }
  }, [code, themeFooter])

  return useMemo(() => footerPageLinks(html).filter((page) => page.slug !== except), [html, except])
}
