import { css } from 'styled-components'
import { getThemeCss } from '~/utils/themeCss'
import { logoPlateColor } from '~/utils/siteBranding'
import { themeRadius, themeSpace } from '~/utils/themeTokens'
import { logoPlate } from '~/utils/darkPalette.mjs'

/**
 * The boxes of the site logo (decision T6 of docs/theme-v2/imagenes-tamanos.md
 * §3.4). A logo is never stretched: it is fitted with `object-fit: contain` in
 * a box defined by its height, and its width follows the image up to a maximum.
 *
 * The sizes come from `components.header.base`: `logo_height` / `logo_width`
 * (the header and the headers of its overlays) and `screen_logo_height` /
 * `screen_logo_width` (standalone screens).
 */
const LOGO_KEYS = {
  // the header and the headers of its overlays (SearchProducts)
  header: { height: 'logo_height', maxWidth: 'logo_width' },
  // standalone screens (ResetPassword, the site out of service)
  screen: { height: 'screen_logo_height', maxWidth: 'screen_logo_width' },
  // over the mobile home hero: up to the screen logo's height, never filled
  hero: { maxHeight: 'screen_logo_height' }
}

// The sizes of a logo box of `kind` in `base` (components.header.base)
const logoSizes = (base, kind) => {
  const keys = LOGO_KEYS[kind]
  if (!keys) return keys
  return Object.fromEntries(Object.entries(keys).map(([box, key]) => [box, base[key]]))
}

/**
 * The box of a logo (`header`, `screen` or `hero`) with the sizes of the theme
 * (`components.header.base`), in px.
 */
export const logoBox = (theme, kind) => logoSizes(theme.values.components.header.base, kind)

// A logo box of CSS lengths
export const logoBoxCss = ({ height, maxHeight, maxWidth } = {}) => css`
  width: auto;
  height: ${height || 'auto'};
  ${maxHeight && `max-height: ${maxHeight};`}
  max-width: ${maxWidth || '100%'};
  object-fit: contain;
`

// A light surface under art without a dark version, inside the art's own box
const plateCss = (theme, background) => `
  box-sizing: border-box;
  padding: ${themeSpace(theme, 'xs')};
  border-radius: ${themeRadius(theme, 'sm')};
  background-color: ${background};
`

/** Paint a selected theme surface inside the existing logo box. */
export const surfaceLogoPlateProps = (plate) => plate
  ? { 'data-logo-plate': 'surface', style: { '--site-logo-plate': plate } }
  : {}

/** The plate of an `entityLogo` ('light' | 'dark') on a logo `<img>`; logoPlateCss paints it. */
export const entityLogoPlateProps = (plate) => plate ? { 'data-logo-plate': plate } : {}

/**
 * Paint the surface selected for a header or footer logo. Other screens keep
 * the light header plate when their mode-based logo asks for one in dark mode;
 * `data-logo-plate='dark'` is the inverse surface under a dark-background logo.
 */
export const logoPlateCss = (theme) => `
  ${theme.light ? `&[data-logo-plate] { ${plateCss(theme, logoPlate(theme.light.values))} }` : ''}
  ${theme.light ? '' : `&[data-logo-plate='light'] { ${plateCss(theme, logoPlateColor(theme, 'light'))} }`}
  &[data-logo-plate='surface'] { ${plateCss(theme, 'var(--site-logo-plate)')} }
  /* art drawn for a dark background (entityLogo) on a light surface */
  &[data-logo-plate='dark'] { ${plateCss(theme, logoPlateColor(theme, 'dark'))} }
`

/**
 * The plate of a logo painted as a `background-image` (a store's tile): the
 * plate's color behind it and the image inside its padding, so the tile keeps
 * its own size and radius. The attribute is entityLogo's `plate`.
 */
export const logoPlateBackdropCss = (theme) => `
  &[data-logo-plate] { box-sizing: border-box; padding: ${themeSpace(theme, 'xs')}; background-origin: content-box; }
  &[data-logo-plate='light'] { background-color: ${logoPlateColor(theme, 'light')}; }
  &[data-logo-plate='dark'] { background-color: ${logoPlateColor(theme, 'dark')}; }
`

/**
 * Dark mode: an illustration of the theme with transparency (`images.empty.*`,
 * `placeholder.loyalty_level`), which has no dark version, on the light
 * theme's surface. '' in light.
 */
export const artPlateCss = (theme) => theme.light
  ? plateCss(theme, theme.light.values.tokens.color.surface)
  : ''

// The CSS of a logo box of the theme (see logoBox; its view), with its dark plate
export const themeLogoBoxCss = (theme, kind) => css`
  ${logoBoxCss(logoSizes(getThemeCss(theme, 'header').base, kind))}
  ${logoPlateCss(theme)}
`
