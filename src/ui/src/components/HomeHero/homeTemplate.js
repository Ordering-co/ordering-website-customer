import { themeValue } from '~/utils/themeTokens'

// `hero`: the banner with the photo, refined (the default). `nearby`: a compact band with the address and the stores
// near the visitor, before they type anything. `explore`: large store types with photos and dishes of the
// featured stores. The three start the order from the same address.
export const HOME_TEMPLATE_HERO = 'hero'
export const HOME_TEMPLATE_NEARBY = 'nearby'
export const HOME_TEMPLATE_EXPLORE = 'explore'

const TEMPLATES = [HOME_TEMPLATE_HERO, HOME_TEMPLATE_NEARBY, HOME_TEMPLATE_EXPLORE]

// The home's design, by `components.home_hero.base.template`. A theme without it, or with a value this code does
// not know, is `hero`, the schema's default: the schema's `$value` and this fallback change together. A theme that saved other `home_hero` values keeps them.
export const homeTemplate = (theme) => {
  // Development only: `?home_template=<value>` forces a design to compare them without publishing a theme. The
  // condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('home_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, 'home_hero', 'base.template')
  return TEMPLATES.includes(template) ? template : HOME_TEMPLATE_HERO
}
