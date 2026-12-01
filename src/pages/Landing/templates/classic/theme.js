import { createGlobalStyle, css } from 'styled-components'
import { getThemeCss, getThemeMobileCss, MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { themeColor } from '~/utils/themeColors'
import { pageGutter, pageMaxWidth, themeText } from '~/utils/themeTokens'
import { CONTENT_WIDTH, PAGE_WIDTH } from '../../contentWidth'
import { measure } from '../shared/measure'

// ---- where the layout changes ---------------------------------------------------------------------------
// COMPACT is the theme's phone cut (MOBILE_WEB_MAX_WIDTH, where `platforms.mobile_web` applies and the header turns
// into its menu button); the theme has no other breakpoint, so TABLET, where the two-column pieces become one, is
// this design's own.
export const COMPACT = MOBILE_WEB_MAX_WIDTH - 1
export const TABLET = 1040

// ---- the design's own proportions: named once, used by every section ---------------------------------------
// The content column: the width of the header's and the footer's (chrome), so the left edges of every section line up.
export { CONTENT_WIDTH, PAGE_WIDTH }
// the hero's text takes this share of the column, the photo the rest (and reaches the edge of the page)
export const HERO_TEXT_SHARE = 0.42
export const HERO_MEDIA_SHARE = Number((1 - HERO_TEXT_SHARE).toFixed(2))
// the hero's photo block: 6:5 beside the text, 5:4 above it on a phone
export const HERO_RATIO = '6 / 5'
export const HERO_RATIO_PHONE = '5 / 4'
// the photos of the gallery: portrait tiles; a lone photo is wide, and a lead across a phone's width is 4:3
export const TILE_RATIO = '3 / 4'
export const WIDE_RATIO = '4 / 3'
export const LONE_PHOTO_WIDTH = measure(60)
// the first band under the services strip starts this close to the hero (a share of the section space)
export const AFTER_STRIP_SHARE = 0.72
// the app's band is this share of a section's space
export const APP_SHARE = 0.6
// the reviews' average is this share of the name's size
export const AVERAGE_SHARE = 0.8
// two-column pieces: the title or the information at the start, the content at the end
export const STORY_SPLIT = 'minmax(0, 4fr) minmax(0, 7fr)'
export const REVIEWS_SPLIT = 'minmax(0, 4fr) minmax(0, 8fr)'
export const VISIT_SPLIT = 'minmax(0, 7fr) minmax(0, 6fr)'
// the size grows with the width between the phone's value and the desktop's: reaching the desktop's at about 1000px
// (the name) and 870px (the space of each section)
const TITLE_VW = 8
const SPACE_VW = 12

/** The content column of every section: the theme's `Page width` (the header's and the footer's too), centered. */
export const classicColumn = (theme) => css`
  box-sizing: border-box;
  width: 100%;
  max-width: ${pageMaxWidth(theme)};
  margin-inline: auto;
  ${themeText(theme, 'body', { props: ['size', 'family'] })}
`

/** The page's sides: the theme's gutter, as padding outside the column. */
export const classicEdge = (theme) => `${pageGutter(theme)}px`

// A setting of the design (`components.landing.base.classic_*`) as CSS: the desktop value, and the phone's
// (`platforms.mobile_web`) when the theme has one.
const setting = (theme, key) => {
  const desktop = getThemeCss(theme, 'landing')?.base?.[key]
  const phone = getThemeMobileCss(theme, 'landing')?.base?.[key] ?? desktop
  return { desktop, phone }
}

/**
 * The size of the name (`classic_title_size`) and the space around each section (`classic_section_space`): the
 * phone's value at a phone's width and the desktop's from there, growing with the width in between.
 */
export const classicTitleSize = (theme) => {
  const { desktop, phone } = setting(theme, 'classic_title_size')
  return `clamp(${phone}, ${TITLE_VW}vw, ${desktop})`
}
export const classicSectionSpace = (theme) => {
  const { desktop, phone } = setting(theme, 'classic_section_space')
  return `clamp(${phone}, ${SPACE_VW}vw, ${desktop})`
}

/**
 * What the sections of the design share, on the page while the design is: the two settings as variables, and the
 * rhythm of the bands. A band (`data-classic-band`) takes the theme's alternate surface every second time whatever
 * sections the store has, and the first one after the services strip starts closer to the hero.
 */
export const ClassicPage = createGlobalStyle`
  :root {
    --classic-title: ${({ theme }) => classicTitleSize(theme)};
    --classic-space: ${({ theme }) => classicSectionSpace(theme)};
  }
  main > [data-classic-band]:nth-child(even of [data-classic-band]) {
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  }
  main > [data-classic-strip] + [data-classic-band] {
    padding-top: calc(var(--classic-space) * ${AFTER_STRIP_SHARE});
  }
`
