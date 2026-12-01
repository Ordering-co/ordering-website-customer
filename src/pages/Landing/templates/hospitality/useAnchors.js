import { useLocation } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { brandGift, brandRewards } from '~/utils/franchiseBrand'
import { useLanguage } from '~components/contexts/LanguageContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { CATERING_PATH, STORY_PATH } from '../../../InnerPages/routes'
import { jumpTo } from '../../chrome/navigate'
import { useFranchiseStores } from '../../useFranchiseStores'
import { browseRows } from '../deals/text'
import { useCatering } from '../editorial/Frame'
import { useAnchorLink } from '../editorial/useAnchors'
import { useStory } from '../editorial/useStory'

/**
 * The links of the header and the footer to the sections of this page, in the theme's order: only those the theme shows and that
 * have something to say (the menu, catering trays, rewards and the eGift card the brand wrote, the story, stores). Same shape as the
 * editorial's, `[{ key, id, label }]`, so `HomeFooter` serves them. The menu is `featured`, catering `deals`, rewards `services`,
 * the eGift card `gallery`.
 */
export const useAnchors = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const { sections } = usePageSections('landing')
  const { menu, trays } = useCatering()
  const stores = useFranchiseStores()
  const story = useStory()
  const has = {
    featured: browseRows(menu.data).length > 0,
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
    locations: t('LANDING_HOSPITALITY_FIND_TITLE', 'Find a location')
  }
  return sections
    .filter((section) => section.visible && has[section.key])
    .map(({ key }) => ({ key, id: `landing-${key}`, label: labels[key], page: { deals: CATERING_PATH, about: STORY_PATH }[key] }))
}

/**
 * `linkOf(anchor)`: where a link to a section of this page goes, `{ href, onClick, page? }`. The catering and the story (an anchor with
 * a `page`) go to their pages. Any other section, the stores' too, scrolls on the home; from another page it is a plain link that
 * loads the home at it.
 */
export const useSectionLink = () => {
  const { pathname } = useLocation()
  const pageLink = useAnchorLink()
  return (anchor) => {
    if (anchor.page) return pageLink(anchor)
    return pathname === '/' ? { href: `#${anchor.id}`, onClick: jumpTo(anchor.id) } : { href: `/#${anchor.id}` }
  }
}
