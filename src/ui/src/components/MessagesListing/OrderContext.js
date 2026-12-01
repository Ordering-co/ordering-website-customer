import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import { businessLogoPlaceholder } from '~/utils/themeTokens'
import { entityLogoOr } from '~/utils/siteBranding'
import { themeVisible } from '~/utils/themeVisibility'
import { driverName, statusWord } from './inboxModel'
import {
  Actions,
  Image,
  OrderPanel,
  PanelDriver,
  PanelHead,
  PanelItems,
  PanelTotal,
  StatusStripBox,
  StripActions,
  StripTime,
  StripTitle,
  StripTop,
  WrapperImage
} from './styles'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { EstimateText, StepSegments } from '../OrderDetails/designParts'

// From this width (the app's page layout for a tablet and up) the strip starts open; below it, folded
const WIDE_FROM = 769

// What the context page shows of the order beside its chat, drawn from the same view of the order as its page (the
// customer's words, the four steps, the estimated time): a strip pinned over the messages and, where there is room,
// a column of its own.

/**
 * The order's state over the messages: its title and time, the steps and the way to the order. The steps fold
 * (the button keeps what is left of the chat); an order that is over only says how it ended. Where the order has a
 * column beside the chat the strip is not drawn (see the page's styles).
 */
export const OrderStatusStrip = ({ order, view, onViewOrder }) => {
  const [, t] = useLanguage()
  // a phone starts folded (the messages are what it is for); a wider screen starts with the steps
  const [open, setOpen] = useState(() => window.innerWidth >= WIDE_FROM)
  const over = view.terminal || view.done
  const label = open ? t('MESSAGES_HIDE_STATUS', 'Hide status') : t('MESSAGES_SHOW_STATUS', 'Show status')
  const folded = !open || over
  const estimate = view.estimate
  const time = estimate ? (estimate.isToday ? estimate.time : `${estimate.date}, ${estimate.time}`) : ''
  return (
    <StatusStripBox aria-label={t('MESSAGES_ORDER_STATUS', 'Order status')} data-doc-section='messages-order-status'>
      <StripTop $folded={folded}>
        <div>
          {/* folded, the state is the step in a word (the long title does not fit a line beside the order's button) */}
          <StripTitle title={view.title}>{folded && !over ? statusWord(view) : view.title}</StripTitle>
          {!over && (open ? <EstimateText view={view} plain /> : time && <StripTime>{time}</StripTime>)}
        </div>
        <StripActions>
          <Button size='sm' color='neutral' appearance='outline' onClick={() => onViewOrder(order)}>
            {t('VIEW_ORDER', 'View Order')}
          </Button>
          {!over && (
            <Button shape='icon' appearance='ghost' color='neutral' aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen(!open)}>
              <Icon name={open ? 'chevronUp' : 'chevronDown'} />
            </Button>
          )}
        </StripActions>
      </StripTop>
      {!over && open && <StepSegments view={view} labels={false} />}
    </StatusStripBox>
  )
}

/**
 * The order in a column beside the chat: the store, how it goes, the driver, what was ordered and the total, with
 * the way to the whole order.
 */
export const OrderPanelColumn = ({ order, view, onViewOrder, onReorder }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ parsePrice, optimizeImage }] = useUtils()
  const logo = entityLogoOr(theme, order.business, businessLogoPlaceholder(theme))
  const total = order.summary?.total ?? order.total
  const over = view.terminal || view.done
  // as the orders page: the order has a cart to rebuild and the theme offers the button (visibility orders.reorder_button)
  const canReorder = !!onReorder && !!order.cart && typeof order.id === 'number' && themeVisible(theme, 'orders.reorder_button')
  return (
    <OrderPanel aria-label={`${t('INVOICE_ORDER_NO', 'Order No.')} ${order.id}`} data-doc-section='messages-order-panel'>
      <PanelHead>
        <WrapperImage><Image plate={logo.plate} bgimage={optimizeImage(logo.src, 'h_50,c_limit')} /></WrapperImage>
        <div>
          <h2>{order.business?.name}</h2>
          <p>{t('INVOICE_ORDER_NO', 'Order No.')} {order.id}</p>
        </div>
      </PanelHead>
      <section aria-label={t('MESSAGES_ORDER_STATUS', 'Order status')}>
        <StripTitle>{view.title}</StripTitle>
        {!over && <EstimateText view={view} plain />}
        <StepSegments view={view} />
      </section>
      {order.driver && !over && (
        <PanelDriver>
          <span>{t('DRIVER', 'Driver')}</span>
          {driverName(order)}
        </PanelDriver>
      )}
      {order.products?.length > 0 && (
        <PanelItems aria-label={t('PRODUCTS', 'Products')}>
          {order.products.map((product) => (
            <li key={product.id}>
              <span>{product.quantity} × {product.name}</span>
              <span>{parsePrice(product.total ?? product.price * product.quantity)}</span>
            </li>
          ))}
        </PanelItems>
      )}
      {total !== undefined && total !== null && (
        <PanelTotal><span>{t('TOTAL', 'Total')}</span><span>{parsePrice(total)}</span></PanelTotal>
      )}
      {/* a finished order is for ordering again (the main action); one that goes on is for following it */}
      {canReorder
        ? (
          <Actions>
            <Button color={over ? 'neutral' : 'primary'} appearance={over ? 'outline' : 'solid'} onClick={() => onViewOrder(order)}>{t('VIEW_ORDER', 'View Order')}</Button>
            <Button color={over ? 'primary' : 'neutral'} appearance={over ? 'solid' : 'outline'} onClick={() => onReorder(order)}>{t('REORDER', 'Reorder')}</Button>
          </Actions>
          )
        : <Button color='primary' onClick={() => onViewOrder(order)}>{t('VIEW_ORDER', 'View Order')}</Button>}
    </OrderPanel>
  )
}
