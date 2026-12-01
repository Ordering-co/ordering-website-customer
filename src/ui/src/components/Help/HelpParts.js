import React from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useEvent } from '~components/contexts/EventContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { OrderList as OrderListController } from '~components/components/OrderList'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { generalUtilities } from '~ui/utils'
import { businessLogoPlaceholder } from '~/utils/themeTokens'
import { entityLogoOr } from '~/utils/siteBranding'
import { themeVisible } from '~/utils/themeVisibility'
import { fill, phoneHref } from './helpModel'
import { Group, OrderActions, OrderBox, OrderLogo, OrderText, OrderTop, RowLink, RowStatic, RowText, SectionBlock, SectionTitle } from './styles'

/* The pieces both designs of the help page draw the same way: the last order with its two actions and the contact. */

/** What the page does with an order: open it, or write to its store (the messages page, where each order has its chat). */
export const useHelpActions = () => {
  const [events] = useEvent()
  return {
    viewOrder: (order) => events.emit('go_to_page', { page: 'order_detail', params: { orderId: order?.uuid } }),
    writeStore: () => events.emit('go_to_page', { page: 'messages' })
  }
}

const OrderUI = ({ orderList, render }) => render({ order: !orderList?.loading ? orderList?.orders?.[0] ?? null : null })

/**
 * Asks for the customer's last order (the same one the page always showed: the newest active or completed) and calls
 * `children({ order })` with it, `null` when there is none or there is no session (then nothing is asked).
 */
export const HelpLastOrder = ({ auth, children, ...props }) => {
  if (!auth) return children({ order: null })
  return (
    <OrderListController
      {...props}
      UIComponent={OrderUI}
      render={children}
      orderStatus={[1, 11, 15]}
      useDefualtSessionManager
      paginationSettings={{ initialPage: 1, pageSize: 1, controlType: 'infinity' }}
      noGiftCardOrders
    />
  )
}

const itemsOf = (order) => (order?.products || []).reduce((total, product) => total + (Number(product?.quantity) || 1), 0)

/**
 * The last order: its store, number and date, its status and total, and "View order" with "Message the store". What the
 * theme hides in an order's card (visibility.orders.*) is hidden here too. `primary` makes "Message the store" the main
 * action (the help center), else "View order" is.
 */
export const HelpOrder = ({ order, primary = false }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ optimizeImage, parseDate, parsePrice }] = useUtils()
  const { getOrderStatus } = generalUtilities()
  const { viewOrder, writeStore } = useHelpActions()
  const show = {
    logo: themeVisible(theme, 'orders.business_logo'),
    name: themeVisible(theme, 'orders.business_name'),
    number: themeVisible(theme, 'orders.order_number'),
    date: themeVisible(theme, 'orders.date'),
    status: themeVisible(theme, 'orders.order_status'),
    total: themeVisible(theme, 'orders.total')
  }
  const logo = entityLogoOr(theme, order.business, businessLogoPlaceholder(theme))
  const when = order.delivery_datetime_utc ? parseDate(order.delivery_datetime_utc) : null
  const facts = [
    show.number && fill(t('HELP_ORDER_NUMBER', 'Order no. _number_'), { number: order.id }),
    show.date && when
  ].filter(Boolean).join(' · ')
  const count = itemsOf(order)
  const summary = [
    count > 0 && (count === 1 ? t('HELP_ORDER_ITEM', '1 item') : fill(t('HELP_ORDER_ITEMS', '_count_ items'), { count })),
    show.total && parsePrice(order.summary?.total)
  ].filter(Boolean).join(' · ')
  const status = show.status ? getOrderStatus(order.status)?.value : null
  const view = <Button key='view' data-doc-control='help-view-order' size='md' color={primary ? 'neutral' : 'primary'} appearance='outline' onClick={() => viewOrder(order)}>{t('VIEW_ORDER', 'View Order')}</Button>
  const write = (
    <Button key='write' data-doc-control='help-write-store' size='md' color='primary' appearance={primary ? 'solid' : 'ghost'} onClick={writeStore}>
      <Icon name='chat' aria-hidden='true' />{t('HELP_WRITE_STORE', 'Message the store')}
    </Button>
  )
  return (
    <OrderBox data-doc-section='help-last-order'>
      <OrderTop>
        {show.logo && logo.src && <OrderLogo $image={optimizeImage(logo.src, 'h_50,c_limit')} data-logo-plate={logo.plate || undefined} aria-hidden='true' />}
        <OrderText>
          {show.name && order.business?.name && <span className='store'>{order.business.name}</span>}
          {facts && <span className='facts'>{facts}</span>}
          {(status || summary) && (
            <span className='status'>
              {status && <span className='state'>{status}</span>}
              {summary && <span>{summary}</span>}
            </span>
          )}
        </OrderText>
      </OrderTop>
      <OrderActions>{primary ? [write, view] : [view, write]}</OrderActions>
    </OrderBox>
  )
}

/**
 * The contact of the site (components.help: phone, email, hours): a row each, the phone and the email as links that open
 * the phone and the mail app. Its `children` (an action of the page) go between the title and the rows. Nothing when the
 * three are empty and there are no children.
 */
export const HelpContact = ({ contact, title, id, headingRef, children }) => {
  const [, t] = useLanguage()
  const rows = [
    contact.phone && <RowLink key='phone' data-doc-control='help-call' href={phoneHref(contact.phone)}><Icon name='phone' aria-hidden='true' /><RowText><span>{t('HELP_CALL', 'Call')}</span><span dir='auto'>{contact.phone}</span></RowText></RowLink>,
    contact.email && <RowLink key='email' data-doc-control='help-email' href={`mailto:${contact.email}`}><Icon name='envelope' aria-hidden='true' /><RowText><span>{t('HELP_EMAIL_US', 'Send an email')}</span><span dir='auto'>{contact.email}</span></RowText></RowLink>,
    contact.hours && <RowStatic key='hours'><Icon name='clock' aria-hidden='true' /><RowText><span>{t('HELP_HOURS', 'Hours')}</span><span dir='auto'>{contact.hours}</span></RowText></RowStatic>
  ].filter(Boolean)
  if (!rows.length && !children) return null
  return (
    <SectionBlock id={id} aria-labelledby={`${id}-title`} data-doc-section='help-contact'>
      <SectionTitle id={`${id}-title`} ref={headingRef} tabIndex={-1}>{title}</SectionTitle>
      {children}
      {rows.length > 0 && <Group>{rows.map((row) => <li key={row.key}>{row}</li>)}</Group>}
    </SectionBlock>
  )
}
