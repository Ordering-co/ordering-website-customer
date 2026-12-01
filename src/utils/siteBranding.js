import { contrast, isLight } from '@orderingco/ordering-theme-engine/colors'
import { publicAssetUrl } from './publicAssetUrl'
import { BUNDLED_IMAGES } from './bundledImages'
import { siteName } from './siteSettings'
import { themeImage } from './themeTokens'
import { GENERIC_FAVICON_PATH } from './iconLinks'
import { composite, logoPlate } from './darkPalette.mjs'
import { getThemeCss } from './themeCss.js'

export const ORDERING_DOMAINS = ['tryordering.com', 'ordering.co', 'orderingplus.com']
export const ORDERING_FAVICON = '/favicon.png'

// The white-label placeholder paths this app used to serve ("My Brand" logo,
// "MB" favicon). Never shown anymore (a white-label site without a logo gets
// none), but a site that still has one of these stored keeps being read as
// unconfigured, not exported: nothing outside this recognition needs them.
const LEGACY_PLACEHOLDER_LOGO = '/default-logo.png'
const LEGACY_PLACEHOLDER_FAVICON = '/default-favicon.png'
const LEGACY_PLACEHOLDER_ASSETS = new Set([LEGACY_PLACEHOLDER_LOGO, LEGACY_PLACEHOLDER_FAVICON])

const currentHostname = () =>
  typeof window === 'undefined' ? '' : window.location.hostname

const brandAssetPath = (value) => {
  const raw = String(value || '').trim()
  if (!raw) return ''
  try {
    return raw.includes('://') ? new URL(raw).pathname : raw.split('?')[0]
  } catch (_) {
    return raw
  }
}

export const isOfficialOrderingHost = (hostname = currentHostname()) => {
  if (!hostname) return false
  return ORDERING_DOMAINS.some(domain => String(hostname).includes(domain))
}

export const isConfiguredBrandAsset = (value) => {
  const path = brandAssetPath(value)
  return !!path && !LEGACY_PLACEHOLDER_ASSETS.has(path)
}

/** The site's logo: a configured one, else Ordering's on an Ordering host; '' otherwise (white label, no logo). */
export const getSiteLogoUrl = (
  configuredLogo,
  orderingLogo,
  hostname = currentHostname()
) => publicAssetUrl(
  (isConfiguredBrandAsset(configuredLogo) ? String(configuredLogo).trim() : '') ||
  (isOfficialOrderingHost(hostname) ? orderingLogo : '')
)

/**
 * The favicon's source: the theme's configured favicon, else its app icon
 * (getThemeAppIcon), else the site's logo (the API's `site.logo`, implementation notes),
 * else Ordering's on an Ordering host; '' otherwise (white label, nothing
 * configured: no favicon link at all).
 */
export const resolveSiteFaviconSource = (
  configuredFavicon,
  siteLogo,
  hostname = currentHostname(),
  appIcon
) =>
  (isConfiguredBrandAsset(configuredFavicon) ? String(configuredFavicon).trim() : '') ||
  (isConfiguredBrandAsset(appIcon) ? String(appIcon).trim() : '') ||
  (isConfiguredBrandAsset(siteLogo) ? String(siteLogo).trim() : '') ||
  (isOfficialOrderingHost(hostname) ? ORDERING_FAVICON : '')

export const getSiteFaviconUrl = (
  configuredFavicon,
  siteLogo,
  hostname = currentHostname(),
  appIcon
) => publicAssetUrl(resolveSiteFaviconSource(configuredFavicon, siteLogo, hostname, appIcon))

/** The site's own image for its favicon: the isotype (a square mark), else the logo; '' with neither usable (mirrors the worker's). */
export const siteFaviconImage = (site) =>
  String([site?.isotype, site?.logo].find(isConfiguredBrandAsset) ?? '').trim()

/**
 * The favicon for dark browser tabs: the site's `logo_dark`, only while the light favicon is the site's own too (the
 * theme's favicon or app icon is the owner's choice); '' otherwise (mirrors the worker's).
 */
export const getSiteDarkFaviconUrl = (configuredFavicon, appIcon, site) =>
  isConfiguredBrandAsset(configuredFavicon) || isConfiguredBrandAsset(appIcon) || !siteFaviconImage(site)
    ? ''
    : getSiteLogoUrl(site?.logo_dark, '', '')

/** The bundled favicon of the host (a PNG): Ordering's; '' off it (white label, none). */
export const getFallbackFaviconUrl = (hostname = currentHostname()) =>
  publicAssetUrl(isOfficialOrderingHost(hostname) ? ORDERING_FAVICON : '')

/**
 * The bundled generic favicon : a neutral square icon, no
 * letters or brand, applied when neither the site nor (on a single-store
 * site) its own business has anything configured. The last resort of the
 * client's favicon fallback (App.js) when the worker's own choice
 * (`window.__CONFIG__.favicon_fallback`, which may be this site's business
 * logo/header instead) is not available — `pnpm start` without the worker.
 */
export const getGenericFaviconUrl = () => publicAssetUrl(GENERIC_FAVICON_PATH)

/**
 * The logo of the site: the theme's (`images.logotype`; with `mobile`,
 * `images.isotype` first) or, without one, the brand of the host
 * (getSiteLogoUrl with the bundled logotype).
 */
export const getThemeLogoUrl = (theme, { mobile = false, hostname = currentHostname() } = {}) => getSiteLogoUrl(
  (mobile && themeImage(theme, 'isotype')) || themeImage(theme, 'logotype'),
  BUNDLED_IMAGES.logos.logotype,
  hostname
)

/**
 * The site's logo (`kind`: 'logotype' | 'isotype') over the app's own surfaces,
 * in the theme's mode. Light: the theme's, else the host's brand (`fallback`,
 * Ordering's bundled one; '' for none). Dark (`theme.light`):
 * `images.<kind>_inverse`; Ordering's white logotype without a logo of the
 * theme; else the light mode's with `plate`, to paint it on the surface it was
 * drawn for (logoPlateCss). `inverse: false`: the surface under it is light.
 * @returns {{src: string, plate: boolean}} `src` is '' without a logo
 */
export const themeModeLogo = (theme, kind, { fallback = BUNDLED_IMAGES.logos[kind], inverse = true, hostname = currentHostname() } = {}) => {
  const dark = !!theme.light
  const configured = themeImage(theme, kind)
  if (dark && inverse) {
    const own = themeImage(theme, `${kind}_inverse`)
    if (isConfiguredBrandAsset(own)) return { src: publicAssetUrl(own.trim()), plate: false }
    // (only the logotype: the bundle's two isotype files are one drawing)
    if (kind === 'logotype' && fallback && !isConfiguredBrandAsset(configured) && isOfficialOrderingHost(hostname)) {
      return { src: publicAssetUrl(BUNDLED_IMAGES.logos.logotypeInvert), plate: false }
    }
  }
  const src = getSiteLogoUrl(configured, fallback, hostname)
  return { src, plate: dark && !!src }
}

/**
 * Header and footer branding follows the surface that actually paints the logo.
 * The normal slot is for light backgrounds and the inverse slot for dark ones.
 * If the theme only has the other variant, its plate must be an appropriate
 * theme surface with at least 3:1 contrast against the bar. Without such a
 * surface the caller can show the site name.
 */
export const themeSurfaceLogo = (theme, kind, {
  background = getThemeCss(theme, 'header').base.background,
  fallback = BUNDLED_IMAGES.logos[kind],
  hostname = currentHostname()
} = {}) => {
  const palette = theme.values.tokens.color
  const surface = composite(background, palette.background)
  const lightSurface = isLight(surface)
  const normal = themeImage(theme, kind)
  const inverse = themeImage(theme, `${kind}_inverse`)
  const configured = isConfiguredBrandAsset(normal) || isConfiguredBrandAsset(inverse)
  const ordering = !configured && fallback && isOfficialOrderingHost(hostname)
  const lightLogo = isConfiguredBrandAsset(normal) ? normal : ordering ? fallback : ''
  const darkLogo = isConfiguredBrandAsset(inverse)
    ? inverse
    : ordering && kind === 'logotype' ? BUNDLED_IMAGES.logos.logotypeInvert : ''
  const matching = lightSurface ? lightLogo : darkLogo
  const other = lightSurface ? darkLogo : lightLogo

  if (matching) return { src: publicAssetUrl(matching), plate: null, configured, surface }

  if (!other) return { src: '', plate: null, configured, surface }

  const plates = [
    palette.inverse_surface,
    theme.light && logoPlate(theme.light.values),
    palette.surface,
    palette.background,
    theme.light?.values.tokens.color.surface
  ]
  const plate = plates
    .filter(Boolean)
    .map((color) => composite(color, surface))
    .find((color) => isLight(color) === !lightSurface && contrast(color, surface) >= 3)

  return { src: plate ? publicAssetUrl(other) : '', plate: plate || null, configured, surface }
}

/**
 * The logo of an entity (a store, a brand, the site: `{ logo, logo_dark }`) for
 * the surface that paints it. `logo` is for light backgrounds and the fallback;
 * `logo_dark` is for dark ones. `logo_dark === logo` means the only file is for
 * a dark background (the API's convention). `dark` defaults to the theme's mode
 * (`theme.light`: the theme is the dark one); pass it when the surface differs.
 *
 * Without the matching file the other one goes on a plate, to paint it on the
 * surface it was drawn for (`data-logo-plate`, logoPlateCss): `'light'` (dark
 * surface, art for light) or `'dark'` (light surface, art for dark).
 * Without `logo_dark` everything is as before: `logo`, plate only in dark mode.
 * @returns {{src: string, plate: 'light'|'dark'|null}} `src` is '' without a logo
 */
export const entityLogo = (theme, entity, { dark = !!theme.light } = {}) => {
  const text = (value) => (typeof value === 'string' ? value.trim() : '')
  const light = text(entity?.logo)
  const night = text(entity?.logo_dark)
  if (dark) return night ? { src: night, plate: null } : { src: light, plate: light ? 'light' : null }
  if (light && night !== light) return { src: light, plate: null }
  return { src: light || night, plate: light || night ? 'dark' : null }
}

/** entityLogo, or `placeholder` (never on a plate) when the entity has no logo at all. */
export const entityLogoOr = (theme, entity, placeholder, options) => {
  const own = entityLogo(theme, entity, options)
  return own.src ? own : { src: placeholder || '', plate: null }
}

/**
 * entityLogo for a bar whose color is not the theme's mode (a dark header of a light theme and the reverse): `surface`
 * is the composited background `themeSurfaceLogo` returns.
 */
export const surfaceEntityLogo = (theme, entity, surface) => entityLogo(theme, entity, { dark: !isLight(surface) })

/**
 * The color of an entityLogo `plate` ('light': the light theme's header surface, or the page's own background in a
 * light theme, where a dark surface (a dark header) paints it; 'dark': the inverse surface); '' for none.
 */
export const logoPlateColor = (theme, plate) => plate === 'dark'
  ? theme.values.tokens.color.inverse_surface
  : plate === 'light' ? (theme.light ? logoPlate(theme.light.values) : theme.values.tokens.color.background) : ''

/**
 * Whether `src` is one of the logos made for dark backgrounds: the theme's
 * inverse ones or Ordering's white logotype.
 */
export const isInverseLogo = (theme, src) => !!src && [
  themeImage(theme, 'logotype_inverse'),
  themeImage(theme, 'isotype_inverse'),
  BUNDLED_IMAGES.logos.logotypeInvert
].some((logo) => !!logo && publicAssetUrl(logo.trim()) === publicAssetUrl(src))

/**
 * The app's icon: the theme's (`images.app_icon`), else its isotype
 * (`images.isotype`, not the white-label placeholder); null with neither.
 */
export const getThemeAppIcon = (theme) => {
  const isotype = themeImage(theme, 'isotype')
  return themeImage(theme, 'app_icon') || (isConfiguredBrandAsset(isotype) ? isotype.trim() : null)
}

/**
 * The theme's logo for dark backgrounds: with `mobile` the isotype
 * (`images.isotype_inverse`, else the isotype: `images.isotype`, not the
 * white-label placeholder), else the logotype (`images.logotype_inverse`);
 * '' without one, for the caller's logotype.
 */
export const getThemeInverseLogo = (theme, { mobile = false } = {}) => {
  if (!mobile) return themeImage(theme, 'logotype_inverse') || ''
  const isotype = themeImage(theme, 'isotype')
  return themeImage(theme, 'isotype_inverse') || (isConfiguredBrandAsset(isotype) ? isotype.trim() : '')
}

/**
 * Which brand the header shows (implementation notes, Single Restaurant): the site's
 * own logo image (`logotypeSrc`/`isotypeSrc`), else — only when the whole
 * site is one store (`singleStore`) — that store's own logo (`storeLogo`),
 * else its name as text; null with nothing to show at all (no LogoHeader).
 * `logoSrc` is whichever single image a caller with no desktop/mobile pair
 * (BusinessStickyHeader) can use as-is.
 * `storeLogo` is the store's `entityLogo` for the header's surface and `storePlate` its plate.
 * @param {{logotypeSrc?: string, isotypeSrc?: string, storeLogo?: string, storePlate?: 'light'|'dark'|null, name?: string, singleStore?: boolean}} args
 */
export const headerBrand = ({ logotypeSrc, isotypeSrc, storeLogo, storePlate, name, singleStore } = {}) => {
  if (logotypeSrc || isotypeSrc) {
    return { kind: 'site', logotypeSrc: logotypeSrc || null, isotypeSrc: isotypeSrc || null, logoSrc: logotypeSrc || isotypeSrc }
  }
  if (singleStore && storeLogo) return { kind: 'store', storeLogo, logoSrc: storeLogo, ...(storePlate && { plate: storePlate }) }
  if (name) return { kind: 'name', name }
  return null
}

// The header's last-known Single Restaurant store logo , kept
// across reloads of a page with neither a live business nor a cart of the
// store to read it from (orders, profile). shortcut: one value per store
// slug, never cleared besides being overwritten; a stale logo from a since
// rebranded store only shows until the next time the store's own page is
// visited and publishes a fresh one.
const storedBrandLogoKey = (slug) => `header_store_logo:${slug}`

/**
 * The slug's last published store logo (`writeStoredBrandLogo`) as `{ logo, logo_dark }`, or null. A value saved
 * before `logo_dark` is the plain `logo`. try/catch: localStorage can throw (Safari private mode, quota); losing the
 * cached logo is cosmetic, never a crash.
 */
export const readStoredBrandLogo = (slug) => {
  if (!slug) return null
  try {
    const raw = window.localStorage.getItem(storedBrandLogoKey(slug))
    if (!raw) return null
    return raw.startsWith('{') ? JSON.parse(raw) : { logo: raw }
  } catch (_) {
    return null
  }
}

/** Persists `entity` (`{ logo, logo_dark }`, or the plain logo) as the slug's last published store logo; clears it without a logo. */
export const writeStoredBrandLogo = (slug, entity) => {
  if (!slug) return
  const { logo, logo_dark: logoDark } = typeof entity === 'string' ? { logo: entity } : entity || {}
  try {
    if (logo || logoDark) window.localStorage.setItem(storedBrandLogoKey(slug), JSON.stringify({ logo: logo || '', logo_dark: logoDark || '' }))
    else window.localStorage.removeItem(storedBrandLogoKey(slug))
  } catch (_) {}
}

/** The site's name when neither the theme nor the site has one. */
export const DEFAULT_SITE_NAME = 'My Site'

/**
 * The site's name: the theme's (`site.name`), else the site's (the API's
 * `site.name`), else `fallback` ('My Site'). The app's own name
 * (`settings.app_name`) is the vendor's, never the site's: it is not read.
 */
export const getSiteName = ({ theme, site, fallback = DEFAULT_SITE_NAME } = {}) => {
  const trim = (value) => String(value ?? '').trim()
  return siteName(theme) || trim(site?.name) || fallback
}
