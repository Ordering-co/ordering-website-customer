import { useLanguage } from '~components/contexts/LanguageContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { useFranchiseStores } from '../../useFranchiseStores'
import { useCoupons } from '../shared/useCoupons'
import { useMainRead } from '../editorial/Frame'
import { browseRows } from './text'

/**
 * The links of the footer to the sections of this page, in the theme's order: only those the theme shows and that have
 * something to say. Same shape as the editorial's (`[{ key, id, label, count? }]`), so `useAnchorLink` of the editorial serves
 * both. The menu is `featured`, the coupons `deals`; "Locations" is the page of all the stores.
 */
export const useAnchors = () => {
  const [, t] = useLanguage()
  const { sections } = usePageSections('landing')
  const menu = useMainRead('menu')
  const stores = useFranchiseStores()
  const coupons = useCoupons({ packs: true })
  const has = {
    featured: browseRows(menu.data).length > 0,
    deals: coupons.items.length > 0,
    locations: stores.data?.length > 0
  }
  const labels = {
    featured: t('MENU', 'Menu'),
    deals: t('LANDING_DEALS_NAV', 'Deals'),
    locations: t('LANDING_EDITORIAL_NAV_LOCATIONS', 'Locations')
  }
  return sections
    .filter((section) => section.visible && has[section.key])
    .map(({ key }) => ({ key, id: `landing-${key}`, label: labels[key], count: key === 'locations' ? stores.data.length : undefined }))
}
