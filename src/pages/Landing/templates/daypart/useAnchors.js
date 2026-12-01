import { useTheme } from 'styled-components'
import settings from '~/config'
import { smartBanner } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { useFranchiseStores } from '../../useFranchiseStores'
import { browseRows } from '../deals/text'
import { useMainRead } from '../editorial/Frame'
import { useCoupons } from '../shared/useCoupons'

export { useAnchorLink } from '../editorial/useAnchors'

/**
 * The links of the header and the footer to the sections of this page, in the theme's order: only those the theme shows and that
 * have something to say (the menu's categories, the app's ids, the offers, the stores). Same shape as the editorial's,
 * `[{ key, id, label }]`, so `HomeFooter` serves them. The menu is `featured`, the app `app`, the offers `deals`, the stores `locations`.
 */
export const useAnchors = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const { sections } = usePageSections('landing')
  const menu = useMainRead('menu')
  const coupons = useCoupons({ packs: true })
  const stores = useFranchiseStores()
  const { appleId, androidId } = smartBanner(theme, settings)
  const has = {
    featured: browseRows(menu.data).length > 0,
    app: !!(appleId || androidId),
    deals: coupons.items.length > 0,
    locations: stores.data?.length > 0
  }
  const labels = {
    featured: t('MENU', 'Menu'),
    app: t('LANDING_GET_APP', 'Get our app'),
    deals: t('LANDING_DEALS_TITLE', 'Deals'),
    locations: t('LANDING_EDITORIAL_NAV_LOCATIONS', 'Locations')
  }
  return sections
    .filter((section) => section.visible && has[section.key])
    .map(({ key }) => ({ key, id: `landing-${key}`, label: labels[key] }))
}
