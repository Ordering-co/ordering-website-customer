import React, { Suspense, lazy } from 'react'
import { useTheme } from 'styled-components'

import { PromotionsContainer, PromotionTitle } from './styles'

import { PromotionsController } from '~components/components/PromotionsController'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'
import { useEvent } from '~components/contexts/EventContext'
import { checkSiteUrl } from '~ui/utils'
import { themeVisible } from '~/utils/themeVisibility'
import { usePageSections } from '~ui/hooks/usePageSections'
import { slotButtonOptions } from '~/utils/themeGroups'
import { lazyRetry } from '~/components/LazyRetry'
import { LoadingShape } from './LoadingShape'
import { filterOffers, offerCode } from './offerFacts'
import { PROMOTIONS_TEMPLATE_CLASSIC, promotionsTemplate } from './promotionsTemplate'

// The two designs of the page (components.promotions.base.template) load when the theme asks for one: the other never
// reaches the customer. While one loads, the list's skeleton.
const ClassicPromotions = lazy(() => lazyRetry(() => import('./layouts/ClassicPromotions')))
const CouponPromotions = lazy(() => lazyRetry(() => import('./layouts/CouponPromotions')))

const PromotionsUI = (props) => {
  const {
    offersState,
    handleSearchValue,
    searchValue,
    loadOffers,
    businessSlug
  } = props
  const [, t] = useLanguage()
  const [events] = useEvent()
  const [{ site }] = useSite()
  const theme = useTheme()
  // The page's sections (pages.promotions): the search can be hidden
  const { isVisible } = usePageSections('promotions')
  const template = promotionsTemplate(theme)

  const businessUrlTemplate = checkSiteUrl(site?.business_url_template, '/store/:business_slug')

  const goToBusiness = (business) => {
    if (businessUrlTemplate === '/store/:business_slug' || businessUrlTemplate === '/:business_slug') {
      events.emit('go_to_page', { page: 'business', params: { business_slug: business.slug } })
    } else {
      events.emit('go_to_page', { page: 'business', search: `?${businessUrlTemplate.split('?')[1].replace(':business_slug', '')}${business.slug}` })
    }
  }

  const offers = Array.isArray(offersState?.offers) ? offersState.offers : []
  // a page of one store lists that store's offers (the controller filters them) and no stores
  const singleStore = Boolean(businessSlug)
  const visible = filterOffers(offers, searchValue, { withStores: !singleStore })
  const loading = Boolean(offersState?.loading)
  const error = !loading && offersState?.error ? offersState.error : null

  // What everything under the title needs: the offers (filtered by the search), what the theme hides and what a click does.
  // parts of each offer the theme may hide (visibility promotions.offer.*): its image, description and expiry date, and the
  // line of stores it applies to
  const view = {
    loading,
    error,
    offers: visible,
    allOffers: offers,
    total: offers.length,
    results: visible.length,
    searching: Boolean(searchValue?.trim()),
    searchValue: searchValue || '',
    onSearch: handleSearchValue,
    clearSearch: () => handleSearchValue(''),
    retry: loadOffers,
    singleStore,
    businessSlug,
    show: {
      search: isVisible('search'),
      image: themeVisible(theme, 'promotions.offer.image'),
      description: themeVisible(theme, 'promotions.offer.description'),
      expires: themeVisible(theme, 'promotions.offer.expires'),
      stores: themeVisible(theme, 'promotions.offer.apply_for')
    },
    // the offer card's button (offer_card.slots.action)
    actionProps: slotButtonOptions(theme, 'offer_card', 'action', { color: 'primary', size: 'md' }),
    // "Order here": the code goes to the clipboard (when the offer has one) and the customer to the store
    orderHere: async (offer, business, copyApi) => {
      const code = offerCode(offer)
      if (code) await copyApi.copy(code)
      goToBusiness(business)
    },
    browseStores: () => events.emit('go_to_page', { page: 'search' })
  }

  const Design = template === PROMOTIONS_TEMPLATE_CLASSIC ? ClassicPromotions : CouponPromotions

  return (
    <PromotionsContainer
      data-doc-section='promotions'
      data-doc-state={loading ? 'loading' : error ? 'error' : view.searching && !view.results ? 'search-empty' : !view.total ? 'empty' : 'results'}
      data-doc-template={template}
    >
      <PromotionTitle>
        {t('OFFERS', 'Offers')}
      </PromotionTitle>
      {loading
        ? <LoadingShape coupon={template !== PROMOTIONS_TEMPLATE_CLASSIC} />
        : (
          <Suspense fallback={<LoadingShape coupon={template !== PROMOTIONS_TEMPLATE_CLASSIC} />}>
            <Design view={view} />
          </Suspense>
          )}
    </PromotionsContainer>
  )
}

export const Promotions = (props) => {
  const PromotionsProps = {
    ...props,
    UIComponent: PromotionsUI
  }

  return (
    <PromotionsController {...PromotionsProps} />
  )
}
