import { useTheme } from 'styled-components'
import { brandGift, brandRewards } from '~/utils/franchiseBrand'
import { useLanguage } from '~components/contexts/LanguageContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { CATERING_PATH, STORY_PATH } from '../../../InnerPages/routes'
import { useFranchiseStores } from '../../useFranchiseStores'
import { useCatering } from '../editorial/Frame'
import { useStory } from '../editorial/useStory'
import { squaresOf } from './text'

export { useSectionLink } from '../hospitality/useAnchors'

/**
 * The links of the header and the footer to the sections of this page, in the theme's order: only those the theme shows and that
 * have something to say (the menu's squares, the catering trays, the club and the gift card the brand wrote, the story, the stores).
 * Same shape as the editorial's, `[{ key, id, label }]`, so `HomeFooter` serves them. The menu is `featured`, catering `deals`, the
 * club `services`, the gift card `gallery`, the locator `locations`.
 */
export const useAnchors = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const { sections } = usePageSections('landing')
  const { grid, trays } = useCatering()
  const stores = useFranchiseStores()
  const story = useStory()
  const has = {
    featured: squaresOf(grid).length > 0,
    deals: trays.length > 0,
    services: !!brandRewards(theme),
    gallery: !!brandGift(theme),
    about: !!story.text,
    locations: stores.data?.length > 0
  }
  const labels = {
    featured: t('MENU', 'Menu'),
    deals: t('LANDING_EDITORIAL_NAV_CATERING', 'Catering'),
    services: t('LANDING_HOSPITALITY_NAV_REWARDS', 'Rewards'),
    gallery: t('LANDING_HOSPITALITY_NAV_GIFT', 'Gift cards'),
    about: t('LANDING_EDITORIAL_STORY_TITLE', 'Our story'),
    locations: t('LANDING_EDITORIAL_NAV_LOCATIONS', 'Locations')
  }
  return sections
    .filter((section) => section.visible && has[section.key])
    .map(({ key }) => ({ key, id: `landing-${key}`, label: labels[key], page: { deals: CATERING_PATH, about: STORY_PATH }[key] }))
}
