import React from 'react'
import { useTheme } from 'styled-components'
import { useHistory } from 'react-router-dom'
import { useConfig } from '~components/contexts/ConfigContext'
import { useOrder } from '~components/contexts/OrderContext'
import { Button } from '~ui/src/design-system/components/Button'
import { menuPath } from '~/utils/siteSettings'
import { isPlainClick } from '../../chrome/navigate'

// The order types of the API (`order_types_allowed`, `changeType`): 1 delivery, 2 pickup, 3 eat in
export const ORDER_TYPES = { delivery: 1, pickup: 2, eatin: 3 }

/**
 * The way into the order: a real link to the menu (`menuPath`) that starts it with the chosen type. The app reads
 * `?order_type=` when a page loads (a new tab, a copied link), and a plain click inside the app sets the type
 * on the order (`changeType`, only a type the project allows) before it opens the menu, because a type in the address
 * of a page that is already open would not be read. `orderType`: `delivery`, `pickup`, `eatin` or nothing.
 */
export const StartOrder = ({ orderType, children, ...buttonProps }) => {
  const theme = useTheme()
  const history = useHistory()
  const [{ configs }] = useConfig()
  const [, order] = useOrder()
  const path = menuPath(theme)
  const type = ORDER_TYPES[orderType]
  const allowed = String(configs?.order_types_allowed?.value || '').split('|').map(Number).includes(type)
  const onClick = (event) => {
    if (!isPlainClick(event)) return
    event.preventDefault()
    if (type && allowed) Promise.resolve(order?.changeType?.(type)).catch(() => {})
    history.push(path)
  }
  return (
    <Button {...buttonProps} nativeButton={false} render={<a href={type ? `${path}?order_type=${type}` : path} onClick={onClick} />}>
      {children}
    </Button>
  )
}
