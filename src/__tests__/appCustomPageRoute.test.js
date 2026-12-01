import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// App.js is not mountable in a test: the route's declaration is read from its source.
const app = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../App.js'), 'utf8')

describe('App: the draft preview (/__preview/page) runs no third-party code', () => {
  it('gates analytics, the pixel, push SDKs, the site body code and the head tags on the preview path', () => {
    expect(app).toMatch(/const thirdPartyAllowed = hasConsented && !isPagePreviewPath\(location\.pathname\)/)
    expect(app).toMatch(/\{thirdPartyAllowed && gaId && \(\s*<Analytics /)
    expect(app).toMatch(/\{thirdPartyAllowed && isSegmentWriteKey\(segmentKey\) && \(\s*<AnalyticsSegment /)
    expect(app).toMatch(/\{thirdPartyAllowed && pixelId && FacebookPixel && \(\s*<FacebookPixel /)
    expect(app).toMatch(/\{thirdPartyAllowed && \(siteHtml\(themeUpdated, 'third_party_code\.body'\)[^)]*\)\) && \(\s*<SiteBodyCode /)
    expect(app).toContain('{!isPagePreview && <HelmetTags />}')
    expect(app).toMatch(/if \(configLoading \|\| !thirdPartyAllowed\) return/)
    // no third-party component is left that only waits for consent
    expect(app).not.toMatch(/\{hasConsented && /)
  })
})

describe('App: the Pages of the five fixed addresses', () => {
  it('leaves their resolution to the chunks of those pages, so the entry takes none of it (entry-size)', () => {
    expect(app).not.toMatch(/pagesSlugOf|ownPathOf|PAGES_PATHS|fixedPageStays|pagesRoutes/)
    expect(app).toMatch(/<InnerPage path=\{innerPage\} \/>/)
    expect(app).toMatch(/<LocationsPage \/>/)
  })
})

describe('App: /page/:slug', () => {
  it('is declared only when the site is a Full Website, so any other site keeps /:business_slug/:category_slug', () => {
    expect(app.match(/path=\{CUSTOM_PAGE_PATH\}/g)).toHaveLength(1)
    expect(app).toMatch(/\{fullWebsite && !customPageNotFound && \(\s*<Route exact path=\{CUSTOM_PAGE_PATH\}>/)
  })

  it('comes before the business route that a path like /page/foo also matches', () => {
    expect(app.indexOf('path={CUSTOM_PAGE_PATH}')).toBeLessThan(app.indexOf("path='/:business_slug/:category_slug'"))
  })
})

describe('App: /page/<from> of a page turned off', () => {
  it('mounts the lazy CustomPage when the page is not found (it redirects), and imports none of the redirect logic itself (entry-size)', () => {
    expect(app).toMatch(/\{customPageNotFound && <CustomPage pageState=\{customPage\} \/>\}/)
    expect(app).not.toMatch(/PageRedirect|pageRedirects|redirectSlugOf|pageRedirectPath/)
  })
})
