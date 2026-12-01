import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { goTo } from '~/pages/Landing/chrome/navigate'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Cta } from './Cta'
import { sectionText } from './text'

/** "Order now": a band with a button to the menu (`menuPath`, `/order` on a Full Website). */
export const OrderCta = ({ section }) => {
  const [, t] = useLanguage()
  const history = useHistory()
  const path = menuPath(useTheme())
  const { title, label } = sectionText(section)
  return <Cta section={section} type='order_cta' title={title} label={label || t('ORDER_NOW', 'Order now')} href={path} onClick={goTo(history, path)} />
}
