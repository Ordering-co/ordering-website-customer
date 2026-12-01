import React, { useState } from 'react'
import { useTheme } from 'styled-components'

import { useLanguage } from '~components/contexts/LanguageContext'
import { themeLayoutMode } from '~/utils/themeTokens'
import { themeHidden } from '~/utils/themeVisibility'
import { TabsAction, TabsNavigation, TabsScrollArea, slotTabsOptions } from '~ui/src/design-system/components/Tabs'
import { OrdersOption } from '~ui/src/components/OrdersOption'
import { Container, MyOrdersMenuContainer, Title } from '../styles'

/* "Previously ordered" of the store search (`hideOrders`): the stores and the products the customer ordered before, in
   its tabs (and the professionals in an appointments site), above the list of stores. It is not the orders page: its own tabs, with no designs to choose. */
export const PreviouslyOrdered = (props) => {
  const { isFromBusinessListingSearch, businessesSearchList, onProductRedirect } = props
  const [, t] = useLanguage()
  const theme = useTheme()
  // the bar of tabs of the orders_page.slots.tabs size and style
  const tabsProps = slotTabsOptions(theme, 'orders_page', 'tabs')
  const hideProductsTab = themeHidden(theme, 'orders.products_tab')
  const hideBusinessTab = themeHidden(theme, 'orders.business_tab')
  // an appointments site also offers the professionals the customer had
  const hasProfessionals = themeLayoutMode(theme) === 'appointments'
  const tabs = [
    { key: 'business', value: t('BUSINESS_MENU_PAGE', 'Business'), disabled: hideBusinessTab },
    { key: 'products', value: t('PRODUCTS_MENU_PAGE', 'Products'), disabled: hideProductsTab },
    { key: 'professionals', value: t('PROFESSIONALS', 'Professionals'), disabled: !hasProfessionals }
  ].filter((tab) => !tab.disabled)
  // it opens on the first tab the theme shows
  const [selectedOption, setSelectedOption] = useState(tabs[0]?.key ?? 'business')
  const [isEmptyBusinesses, setIsEmptyBusinesses] = useState(false)
  const [businessOrderIds, setBusinessOrderIds] = useState([])

  const allEmpty = isEmptyBusinesses || businessOrderIds?.length === 0
  const hidden = { business: hideBusinessTab, products: hideProductsTab, professionals: !hasProfessionals }

  return (
    <>
      {!allEmpty && <h2>{t('PREVIOUSLY_ORDERED', 'Previously ordered')}</h2>}
      <Container data-doc-section='order-history' hideOrders initialHeight={isFromBusinessListingSearch}>
        <Title>{t('MY_ORDERS', 'My Orders')}</Title>
        {!allEmpty && tabs.length > 0 && (
          <TabsScrollArea {...tabsProps} spaceAfter='xl'>
            <MyOrdersMenuContainer className='category-lists'>
              <TabsNavigation tone='contrast' {...tabsProps}>
                {tabs.map((tab) => (
                  <TabsAction
                    data-doc-control='order-history-tab'
                    data-doc-tab={tab.key}
                    noWrap
                    key={tab.key}
                    onClick={() => setSelectedOption(tab.key)}
                    active={selectedOption === tab.key}
                  >
                    {tab.value}
                  </TabsAction>
                ))}
              </TabsNavigation>
            </MyOrdersMenuContainer>
          </TabsScrollArea>
        )}
        {!hidden[selectedOption] && (
          <OrdersOption
            {...props}
            titleContent={t('PREVIOUSLY_ORDERED', 'Previously ordered')}
            hideOrders
            isBusiness={selectedOption === 'business'}
            isProducts={selectedOption === 'products'}
            isProfessionals={selectedOption === 'professionals'}
            activeOrders
            pastOrders
            preOrders
            businessesSearchList={businessesSearchList}
            setIsEmptyBusinesses={setIsEmptyBusinesses}
            businessOrderIds={businessOrderIds}
            setBusinessOrderIds={setBusinessOrderIds}
            onProductRedirect={onProductRedirect}
          />
        )}
      </Container>
    </>
  )
}

export default PreviouslyOrdered
