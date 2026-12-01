import { useLanguage } from '~components/contexts/LanguageContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { STORY_PATH } from '../../../InnerPages/routes'
import { useFranchiseStores, useMainStore } from '../../useFranchiseStores'
import { useStoreLanding } from '../../useStoreLanding'
import { useCoupons } from '../shared/useCoupons'
import { useMainRead } from '../editorial/Frame'
import { useStory } from '../editorial/useStory'
import { traysOf, trioOf } from './text'

/**
 * The links of the header and the footer to the sections of this page, in the theme's order: only those the theme shows and
 * that have something to say. Same shape as the editorial's (`[{ key, id, label, count? }]`), so `useAnchorLink` of the
 * editorial serves both. The planner is `services` (party trays), the tickets `deals`, the stores' finder `locations`.
 */
export const useAnchors = () => {
  const [, t] = useLanguage()
  const { sections } = usePageSections('landing')
  const story = useStory()
  const menu = useMainRead('menu')
  const { featured } = useStoreLanding(useMainStore().store, ['featured'])
  const stores = useFranchiseStores()
  const coupons = useCoupons()
  const has = {
    // the trio paints only with featured dishes that have a photo: without them the anchor would point at nothing
    featured: trioOf(featured.data, menu.data).length > 0,
    services: traysOf(menu.data).trays.length > 0,
    deals: coupons.items.length > 0,
    about: !!story.text,
    locations: stores.data?.length > 0
  }
  const labels = {
    featured: t('MENU', 'Menu'),
    services: t('LANDING_PARTY_NAV_TRAYS', 'Party trays'),
    deals: t('LANDING_PARTY_NAV_DEALS', 'Deals'),
    about: t('LANDING_EDITORIAL_STORY_TITLE', 'Our story'),
    locations: t('LANDING_EDITORIAL_NAV_LOCATIONS', 'Locations')
  }
  return sections
    .filter((section) => section.visible && has[section.key])
    .map(({ key }) => ({ key, id: `landing-${key}`, label: labels[key], count: key === 'locations' ? stores.data.length : undefined, page: key === 'about' ? STORY_PATH : undefined }))
}
