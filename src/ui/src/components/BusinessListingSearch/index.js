import React, { useEffect, useState } from 'react'
import loadable from '@loadable/component'
import Skeleton from 'react-loading-skeleton'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { BusinessSearchList } from '~components/components/BusinessSearchList'
import { BusinessTypeFilter as BusinessTypeFilterController } from '~components/components/BusinessTypeFilter'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { BusinessPreorder } from '~ui/src/components/BusinessPreorder'
import { OrderContextUI } from '~ui/src/components/OrderContextUI'
import { OrderProgress } from '~ui/src/components/OrderProgress'
import { dockOrderContextBar } from '~ui/src/components/Header/orderContextPlacement'
import { lazyRetry } from '~/components/LazyRetry'
import { BUSINESS_SEARCH_TEMPLATE_CLASSIC, businessSearchTemplate } from './businessSearchTemplate'
import { useSearchModel } from './useSearchModel'
import { AddressGate } from './parts/AddressGate'
import { BusinessBanner } from './styles'
import { Page, SrOnly, WIDE_MIN_WIDTH } from './searchStyles'

// What the page shows while its design loads: the field's place and rows
const DesignSkeleton = () => <Skeleton height='3em' count={6} style={{ marginBottom: '0.75em' }} />

// The two designs of the results load when the theme asks for one: the page's chunk stays small and a store draws only its own
const designs = { fallback: <DesignSkeleton /> }
const ClassicSearch = loadable(() => lazyRetry(() => import('./layouts/ClassicSearch')), designs)
const DishesSearch = loadable(() => lazyRetry(() => import('./layouts/DishesSearch')), designs)

// The store types of the project come from the submodule's controller (it asks `/business_types` for this address): this hands
// them to the page and draws nothing
const TypesBridge = ({ typesState, onTypes }) => {
  const types = typesState?.types
  useEffect(() => {
    onTypes((types || []).filter((type) => type?.id != null && type.enabled !== false))
  }, [types])
  return null
}

export const BusinessListingSearchUI = (props) => {
  const { noAddress, defaultTerm, isShowMap, franchiseId } = props
  const [, t] = useLanguage()
  const theme = useTheme()
  const [orderState] = useOrder()
  const { width } = useWindowSize()
  const [types, setTypes] = useState([])
  // the page's h1 is Top Businesses when that carousel shows (it is then its title), otherwise the page names itself
  const [topVisible, setTopVisible] = useState(false)
  const m = useSearchModel({ ...props, setTopVisible }, types)

  if (noAddress) return <AddressGate term={defaultTerm} />

  const design = businessSearchTemplate(theme)
  const Design = design === BUSINESS_SEARCH_TEMPLATE_CLASSIC ? ClassicSearch : DishesSearch
  return (
    <Page data-doc-section='business-search' data-design={design} data-doc-state={isShowMap ? 'map' : m.loading ? 'loading' : m.empty ? 'empty' : 'results'}>
      {dockOrderContextBar(width, theme, orderState?.options?.type) && (
        <BusinessBanner>
          <OrderContextUI isBusinessList isDocked />
        </BusinessBanner>
      )}
      {!topVisible && <SrOnly as='h1'>{t('SEARCH', 'Search')}</SrOnly>}
      {!isShowMap && m.sections.isVisible('order_progress') && <OrderProgress franchiseId={franchiseId} />}
      <Design m={m} wide={width >= WIDE_MIN_WIDTH} />
      {m.preorderBusiness && (
        <DialogOverlay data-doc-section='business-preorder-dialog' open size='xl' onClose={m.closePreorder}>
          <BusinessPreorder business={m.preorderBusiness} handleClick={m.onBusinessClick} showButton />
        </DialogOverlay>
      )}
      <BusinessTypeFilterController hideAllCategory UIComponent={TypesBridge} onTypes={setTypes} />
    </Page>
  )
}

export const BusinessListingSearch = (props) => {
  const BusinessListSearch = {
    ...props,
    UIComponent: BusinessListingSearchUI,
    paginationSettings: { initialPage: 1, pageSize: 25, controlType: 'infinity' }
  }
  return <BusinessSearchList {...BusinessListSearch} />
}
