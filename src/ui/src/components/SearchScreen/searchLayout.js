import { getThemeMobileOverrides } from '~/utils/themeCss'
import { themeValue } from '~/utils/themeTokens'
import { forcedLayout } from './forcedLayout'

// The component of the theme that says what opens when a search field is tapped.
export const SEARCH_BAR = 'search_bar'

// `grouped`: the full screen with the suggestions grouped by type (the phone's default). `list`: the full screen with one list
// whose first row is «Search "text"». `dropdown`: the field stays on the page and the suggestions open under it (computers, their default).
export const SEARCH_LAYOUT_GROUPED = 'grouped'
export const SEARCH_LAYOUT_LIST = 'list'
export const SEARCH_LAYOUT_DROPDOWN = 'dropdown'

const DESKTOP = [SEARCH_LAYOUT_GROUPED, SEARCH_LAYOUT_LIST, SEARCH_LAYOUT_DROPDOWN]
// a phone has no dropdown: the schema's platform node only offers these two
const PHONE = [SEARCH_LAYOUT_GROUPED, SEARCH_LAYOUT_LIST]

/**
 * What a search field opens, one choice for every search field of the site: `components.search_bar.base.layout` on
 * computers and `components.search_bar.platforms.mobile_web.layout` on a phone (`theme.platform` is `mobile_web` below
 * MOBILE_WEB_MAX_WIDTH, the cut of the theme). A theme without it, or with a value this code does not know for that
 * screen, is the schema's default: `dropdown` on computers and `grouped` on a phone (which has no dropdown).
 */
export const searchLayout = (theme) => {
  const phone = theme.platform === 'mobile_web'
  const layout = forcedLayout(phone) || (phone ? getThemeMobileOverrides(theme, SEARCH_BAR)?.base?.layout : themeValue(theme, SEARCH_BAR, 'base.layout'))
  return (phone ? PHONE : DESKTOP).includes(layout) ? layout : phone ? SEARCH_LAYOUT_GROUPED : SEARCH_LAYOUT_DROPDOWN
}

/**
 * The full screen a search takes under `layout`. The dropdown hangs from a field of the page (SearchField); a screen
 * opened by a trigger that is not a field (an icon button, a chip) has nowhere to anchor a menu, so it takes the simple
 * list, the layout closest to it.
 */
export const screenLayout = (layout) => (layout === SEARCH_LAYOUT_DROPDOWN ? SEARCH_LAYOUT_LIST : layout)
