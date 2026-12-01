import { useTheme } from 'styled-components'
import settings from '~/config'
import { brandRewards } from '~/utils/franchiseBrand'
import { smartBanner } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { CATERING_PATH } from '../../../InnerPages/routes'
import { useFranchiseStores } from '../../useFranchiseStores'
import { useCatering } from '../editorial/Frame'
import { storiesOf } from './text'
import { useTrending } from './useTrending'

export { useSectionLink } from '../hospitality/useAnchors'

/**
 * The links of the header and the footer to the sections of this page, in the theme's order: only those the theme shows and that
 * have something to say (trending dishes, the menu's cards, the catering trays, the perks the brand wrote, the app's ids, the stores).
 * Same shape as the editorial's, `[{ key, id, label }]`, so `HomeFooter` serves them. Trending is `featured`, the cards `menu`,
 * catering `deals`, perks `services`, the app `app`, the shops `locations`.
 */
export const useAnchors = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const { sections } = usePageSections('landing')
  const trending = useTrending()
  const { grid, trays } = useCatering()
  const stores = useFranchiseStores()
  const { appleId, androidId } = smartBanner(theme, settings)
  const has = {
    featured: trending.dishes.length > 0,
    menu: storiesOf(grid).length > 0,
    deals: trays.length > 0,
    services: !!brandRewards(theme),
    app: !!(appleId || androidId),
    locations: stores.data?.length > 0
  }
  const labels = {
    featured: t('LANDING_NEIGHBORHOOD_TRENDING_TITLE', 'Trending now'),
    menu: t('LANDING_NEIGHBORHOOD_FEATURED_TITLE', 'Featured'),
    deals: t('LANDING_EDITORIAL_NAV_CATERING', 'Catering'),
    services: t('LANDING_NEIGHBORHOOD_NAV_PERKS', 'Perks'),
    app: t('LANDING_GET_APP', 'Get our app'),
    locations: t('LANDING_NEIGHBORHOOD_FIND_TITLE', 'Find your shop')
  }
  return sections
    .filter((section) => section.visible && has[section.key])
    .map(({ key }) => ({ key, id: `landing-${key}`, label: labels[key], page: { deals: CATERING_PATH }[key] }))
}
