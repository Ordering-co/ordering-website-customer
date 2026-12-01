import { useTheme } from 'styled-components'
import { brandContent, siteName } from '~/utils/siteSettings'
import { useMainStore } from '../../useFranchiseStores'
import { useStoreLanding } from '../../useStoreLanding'

const text = (value) => String(value ?? '').trim()

/**
 * The brand of a franchise field by field: what the site wrote (`brandContent`, '' when it left it empty) over what
 * the main store has, so a site with no brand content at all is the main store's page.
 *
 * ```
 * logo     ← brand.logo     || business.logo
 * logo_dark ← brand.logo_dark, or business.logo_dark while the logo is the main store's. A brand with only a dark file
 *              uses it as both (`logo_dark === logo`: the API's convention for a file made for dark backgrounds)
 * cover    ← brand.cover    || business.header
 * headline ← brand.headline || site name || business.name      (the h1)
 * tagline  ←                   business.description            (the short line under the headline)
 * story    ← brand.story    || business.about
 * name     ←                   site name || business.name      (what "Find your …" calls the brand)
 * ```
 * @param {{ logo: string, logo_dark: string, cover: string, headline: string, story: string }} brand `brandContent(theme)`
 * @param {object|null} business the main store (`useStoreLanding().business.data`)
 * @param {string} name `siteName(theme)`
 */
export const mergeBrand = (brand, business, name) => ({
  logo: text(brand.logo) || text(brand.logo_dark) || text(business?.logo),
  cover: text(brand.cover) || text(business?.header),
  headline: text(brand.headline) || text(name) || text(business?.name),
  tagline: text(business?.description),
  story: text(brand.story) || text(business?.about),
  name: text(name) || text(business?.name)
})

/**
 * The brand the home of a franchise tells (`mergeBrand`) plus how its read is going: `loading` while the stores or the
 * main store's data load, `error` and `retry` for the one that failed (the stores first: without them there is no main
 * store). A franchise with no store is not an error: the brand is what the site wrote. `storeError` is the main store's
 * own read failing with the stores' list fine (the stores' list shows its own message, so the hero does not repeat it).
 */
export const useBrand = () => {
  const theme = useTheme()
  const main = useMainStore()
  const { business } = useStoreLanding(main.store, ['business'])
  const read = main.error ? main : business.error ? business : null
  const content = brandContent(theme)
  return {
    ...mergeBrand(content, business.data, siteName(theme)),
    logo_dark: content.logo || content.logo_dark ? content.logo_dark : text(business.data?.logo_dark),
    loading: main.loading || (main.store !== null && business.loading),
    error: read?.error || null,
    storeError: !main.error && business.error ? business.error : null,
    retry: read?.retry
  }
}
