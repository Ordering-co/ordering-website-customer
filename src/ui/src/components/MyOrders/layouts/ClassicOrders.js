import React, { useEffect, useState } from 'react'
import { useTheme } from 'styled-components'
import { useHistory, useLocation } from 'react-router-dom'

import { themeImage, themeLayoutMode } from '~/utils/themeTokens'
import { usePageSections } from '~ui/hooks/usePageSections'
import { useLanguage } from '~components/contexts/LanguageContext'
import { OrderList } from '~components/components/OrderList'
import { Tabs, TabsContent, TabsList, TabsTrigger, slotTabsOptions } from '~ui/src/design-system/components/Tabs'
import { OrdersOption } from '~ui/src/components/OrdersOption'
import { PreviousProfessionalOrdered } from '~ui/src/components/OrdersOption/PreviousProfessionalOrdered'
import { AccountInviteOnEnter } from '../../AccountInvite'
import { ALL_STATUSES } from '../ordersModel'
import { GiftCardsLink, NoOrders, useGiftCardsInWallet } from './orderParts'

import { AppointmentsTitle, Container, Divider, Title } from '../styles'
import { Badge } from '~ui/src/styles/Badge'
import { TabsBar } from './classicStyles'

/* My orders, `classic` (Tabs and cards): the page of before, refined. The same groups (upcoming, active, past) in the
   order the theme says, one card for each order that says in a glance which store, what it ordered, how it goes and
   what to do next; the tabs are real ones (counts, keyboard, in the address) and only appear when there is more than
   one thing to show. The gift cards are in the wallet: a link takes there. */

const SECTION_LEVEL = 'h2'

// The professionals of an appointments site come from the same orders: this loads them, the page counts them and draws
// them when their tab is open
const ProfessionalsUI = ({ professionals, handleUpdateProfessionals, onData }) => {
  useEffect(() => { onData({ professionals, handleUpdateProfessionals }) }, [professionals])
  return null
}

const Professionals = (props) => (
  <OrderList
    {...props}
    UIComponent={ProfessionalsUI}
    orderStatus={ALL_STATUSES}
    noGiftCardOrders
    useDefualtSessionManager
    paginationSettings={{ initialPage: 1, pageSize: 30, controlType: 'infinity' }}
  />
)

export const ClassicOrders = (props) => {
  const { onRedirectPage } = props
  const [, t] = useLanguage()
  const theme = useTheme()
  const location = useLocation()
  const history = useHistory()
  const layout = themeLayoutMode(theme)
  // the orders page (pages.orders of the theme): its tabs and its groups of orders, ordered and hidden by the theme
  const { sections, isVisible } = usePageSections('orders')
  const showTabs = isVisible('tabs')
  const showUpcoming = isVisible('upcoming_orders')
  const showActive = isVisible('active_orders')
  const showPast = isVisible('past_orders')
  // the bar of tabs of the orders_page.slots.tabs size and style
  const tabsProps = slotTabsOptions(theme, 'orders_page', 'tabs')

  const [isEmptyActive, setIsEmptyActive] = useState({ loading: true, value: false })
  const [isEmptyPast, setIsEmptyPast] = useState({ loading: true, value: false })
  const [isEmptyPreorder, setIsEmptyPreorder] = useState({ loading: true, value: false })
  const [totals, setTotals] = useState({})
  const [professionalsData, setProfessionalsData] = useState({ professionals: [] })
  const professionals = professionalsData.professionals?.length ?? 0
  const hasGiftCardsLink = useGiftCardsInWallet()

  // a group the theme hides never loads: it counts as loaded and empty
  const loading = (showActive && isEmptyActive.loading) || (showPast && isEmptyPast.loading) || (showUpcoming && isEmptyPreorder.loading)
  const emptyActive = !showActive || isEmptyActive.value
  const emptyPast = !showPast || isEmptyPast.value
  const emptyPreorder = !showUpcoming || isEmptyPreorder.value
  const noOrders = emptyActive && emptyPast && emptyPreorder

  // once every group has loaded: each group without orders shows its own empty state (NotFoundSource) under its title
  const groupEmpty = !loading
    ? {
        upcoming: { content: t('NO_UPCOMING_ORDERS', 'You have no upcoming orders') },
        active: { image: themeImage(theme, 'empty.active_orders'), content: t('NO_ACTIVE_ORDERS', 'You have no active orders') },
        past: { image: themeImage(theme, 'empty.past_orders'), content: t('NO_PAST_ORDERS', 'You have no past orders') }
      }
    : {}
  // the band between the groups sits on the side of the past orders that faces another group
  const groupKeys = sections.filter((section) => section.group === 'main' && section.visible).map((section) => section.key)
  const pastAt = groupKeys.indexOf('past_orders')
  const dividerBeforePast = showPast && pastAt > 0
  const dividerAfterPast = showPast && pastAt === 0 && groupKeys.length > 1

  // the tabs: Orders and, in an appointments site, the professionals the customer had; one with nothing is not drawn,
  // and with only one there are no tabs
  const ordersCount = ['upcoming', 'active', 'past'].reduce((sum, key) => sum + (totals[key] ?? 0), 0)
  const appointments = layout === 'appointments'
  const tabs = [
    { key: 'orders', label: t('ORDERS_MENU_PAGE', 'Orders'), count: ordersCount, show: !noOrders },
    { key: 'professionals', label: t('PROFESSIONALS', 'Professionals'), count: professionals, show: appointments && professionals > 0 }
  ].filter((tab) => tab.show)
  const asked = new URLSearchParams(location.search).get('tab')
  const selectTab = (key) => {
    const search = new URLSearchParams(location.search)
    search.set('tab', key)
    history.replace({ pathname: location.pathname, search: `?${search.toString()}`, state: location.state })
  }
  const withTabs = !loading && showTabs && tabs.length > 1
  // without tabs there is only the orders panel, whatever the address says
  const current = withTabs ? (tabs.find((tab) => tab.key === asked)?.key ?? tabs[0].key) : 'orders'

  const common = { ...props, titleLevel: SECTION_LEVEL, refined: true, handleRedirectToCheckout: (uuid) => onRedirectPage && onRedirectPage({ page: 'checkout', params: { cartUuid: uuid } }) }
  const groups = {
    upcoming_orders: () => (
      <OrdersOption key='upcoming' {...common} preOrders emptyState={groupEmpty.upcoming} setIsEmptyPreorder={setIsEmptyPreorder} onTotal={(total) => setTotals((value) => ({ ...value, upcoming: total }))} />
    ),
    active_orders: () => (
      <OrdersOption key='active' {...common} activeOrders emptyState={groupEmpty.active} setIsEmptyActive={setIsEmptyActive} onTotal={(total) => setTotals((value) => ({ ...value, active: total }))} />
    ),
    past_orders: () => (
      <React.Fragment key='past'>
        {dividerBeforePast && <Divider />}
        <OrdersOption {...common} pastOrders emptyState={groupEmpty.past} setIsEmptyPast={setIsEmptyPast} onTotal={(total) => setTotals((value) => ({ ...value, past: total }))} />
        {dividerAfterPast && <Divider />}
      </React.Fragment>
    )
  }
  // the groups stay mounted while the page is loading: they are what loads
  const ordersPanel = noOrders && !loading
    ? <NoOrders onRedirectPage={onRedirectPage} t={t} />
    : groupKeys.filter((key) => groups[key]).map((key) => groups[key]())

  return (
    <>
      <AccountInviteOnEnter entry='orders' />
      <Container data-doc-section='order-history'>
        <Title>{t('MY_ORDERS', 'My Orders')}</Title>
        {appointments && (
          <AppointmentsTitle $level={SECTION_LEVEL}>{t('MY_APPOINTMENTS', 'My appointments')}</AppointmentsTitle>
        )}
        {hasGiftCardsLink && <GiftCardsLink onRedirectPage={onRedirectPage} />}
        {appointments && <Professionals {...props} onData={setProfessionalsData} />}
        {/* one tree whether there are tabs or not (and the orders panel stays mounted when another tab is open): the groups are
            what loads, so they are not unmounted, and asked for again, when the professionals arrive or a tab is chosen */}
        <Tabs value={current} onValueChange={selectTab} group='orders_page' {...tabsProps}>
          {withTabs && (
            <TabsBar>
              <TabsList aria-label={t('ORDERS_TABS_LABEL', 'Sections of My orders')}>
                {tabs.map((tab) => (
                  <TabsTrigger key={tab.key} value={tab.key} data-doc-control='order-history-tab' data-doc-tab={tab.key}>
                    {tab.label}
                    <Badge $count $variant='neutral'>{tab.count}</Badge>
                  </TabsTrigger>
                ))}
              </TabsList>
            </TabsBar>
          )}
          <TabsContent value='orders' keepMounted>{ordersPanel}</TabsContent>
          {withTabs && (
            <TabsContent value='professionals'>
              <PreviousProfessionalOrdered {...professionalsData} />
            </TabsContent>
          )}
        </Tabs>
      </Container>
    </>
  )
}

export default ClassicOrders
