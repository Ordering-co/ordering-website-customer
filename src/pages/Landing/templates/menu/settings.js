import { getThemeCss, getThemeMobileCss } from '~/utils/themeCss'
import { themeValue } from '~/utils/themeTokens'

// The settings of the design `menu` (`components.landing.base.menu_*`, docs/THEMING.md "Home page"). The theme always
// arrives complete, so a value is read as it is: no fallback duplicates a default.

/** What goes beside the name in the hero: `menu_board` (dishes with their price) or `header_photo`. */
export const heroMedia = (theme) => themeValue(theme, 'landing', 'base.menu_hero_media')

/** The dishes each category of the menu shows before "See all" (3 to 12). */
export const dishesPerCategory = (theme) => themeValue(theme, 'landing', 'base.menu_dishes_per_category')

/** The size of the name in the hero as a CSS length, and the phone's own (`platforms.mobile_web`, null when it keeps the desktop's). */
export const titleSizes = (theme) => ({
  size: getThemeCss(theme, 'landing').base.menu_title_size,
  phone: getThemeMobileCss(theme, 'landing')?.base?.menu_title_size ?? null
})
