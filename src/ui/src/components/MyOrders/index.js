import React from 'react'
import { useTheme } from 'styled-components'
import loadable from '@loadable/component'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'

import { themeControlHeight, themeSpace } from '~/utils/themeTokens'
import { lazyRetry } from '~/components/LazyRetry'
import { ORDERS_PAGE_TEMPLATE_CLASSIC, ordersPageTemplate } from './ordersPageTemplate'
import { Container } from './styles'

// What the page shows while its design loads, as its own loading state does: its title and the first cards
const PageSkeleton = () => {
  const theme = useTheme()
  return (
    <Container data-doc-section='order-history' aria-busy='true'>
      <Skeleton height={themeControlHeight(theme, 'choice')} width='40%' style={{ marginBottom: themeSpace(theme, 'xl') }} />
      <Skeleton height={themeControlHeight(theme, 'choice')} count={3} style={{ marginBottom: themeSpace(theme, 'md') }} />
    </Container>
  )
}

// The designs of the orders page load when the theme asks for one (components.orders_page.base.template): the other
// one never loads. "Previously ordered" of the store search is neither of them and has its own, small, file.
const designs = { fallback: <PageSkeleton /> }
const ClassicOrders = loadable(() => lazyRetry(() => import('./layouts/ClassicOrders')), designs)
const TimelineOrders = loadable(() => lazyRetry(() => import('./layouts/TimelineOrders')), designs)
const PreviouslyOrdered = loadable(() => lazyRetry(() => import('./layouts/PreviouslyOrdered')))

/**
 * My orders (`/profile/orders`) in the design the theme chose, and "Previously ordered" (`hideOrders`) of the store
 * search. The page's behavior (groups, sections of the theme, order again, reviews) is the same in both designs.
 */
export const MyOrders = (props) => {
  const theme = useTheme()
  if (props.hideOrders) return <PreviouslyOrdered {...props} />
  const Design = ordersPageTemplate(theme) === ORDERS_PAGE_TEMPLATE_CLASSIC ? ClassicOrders : TimelineOrders
  return <Design {...props} />
}
