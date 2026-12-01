import { useTheme } from 'styled-components'
import settings from '~/config'
import { useConfig } from '~components/contexts/ConfigContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSession } from '~components/contexts/SessionContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { useSiteNavigation } from '~/utils/siteNavigation'
import { appStoreUrl, menuPath, playStoreUrl, siteDescription, siteName, smartBanner } from '~/utils/siteSettings'
import { getFaqItems } from '../../faqItems'
import { useStoreHours } from '../../templates/classic/hours'
import { useFranchiseStores } from '../../useFranchiseStores'
import { useStoreLanding } from '../../useStoreLanding'

// The owner's questions (the Builder's, already in the page's language) come with the site's navigation. While it loads,
// when it fails and when the owner wrote none, the default ones show
const useOwnerItems = () => useSiteNavigation().navigation?.faq

const useCommon = () => {
  const theme = useTheme()
  const [{ language }, t] = useLanguage()
  return { theme, t, language: language?.code, menuPath: menuPath(theme) }
}

/** The questions of one store's page, or of a franchise's (`franchise`: the dishes, ways and hours are its main store's). */
export const useStoreFaqItems = (store, { franchise = false } = {}) => {
  const { theme, ...common } = useCommon()
  const { isVisible } = usePageSections('landing')
  const { business, featured, services, menu } = useStoreLanding(store, ['featured', 'services', 'menu'])
  const stores = useFranchiseStores().data
  const { rows } = useStoreHours(business.data)
  const ownerItems = useOwnerItems()
  return getFaqItems({
    ...common,
    mode: franchise ? 'franchise' : 'single_store',
    name: (franchise && siteName(theme)) || business.data?.name,
    business: business.data,
    featured: featured.data,
    services: services.data,
    menu: menu.data,
    hoursRows: rows,
    stores: franchise ? stores : undefined,
    locationsHref: isVisible('locations') ? '#landing-locations' : common.menuPath
  }, ownerItems)
}

/** The questions of a marketplace's page. */
export const useMarketplaceFaqItems = () => {
  const { theme, ...common } = useCommon()
  const { isVisible } = usePageSections('landing')
  const [{ configs }] = useConfig()
  const [{ auth }] = useSession()
  const { appleId, androidId } = smartBanner(theme, settings)
  const ownerItems = useOwnerItems()
  return getFaqItems({
    ...common,
    mode: 'marketplace',
    name: siteName(theme),
    description: siteDescription(theme),
    orderTypes: String(configs?.order_types_allowed?.value || '').split('|').map(Number),
    appStores: [
      ...(appleId ? [{ label: 'App Store', href: appStoreUrl(appleId) }] : []),
      ...(androidId ? [{ label: 'Google Play', href: playStoreUrl(androidId) }] : [])
    ],
    // as the Partner section: the sign-up redirects a customer who has a session
    partnerHref: !auth && isVisible('partner') ? '/signup_business' : null
  }, ownerItems)
}
