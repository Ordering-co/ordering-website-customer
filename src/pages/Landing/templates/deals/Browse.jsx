import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Icon } from '~ui/src/design-system/components/Icon'
import { goTo } from '../../chrome/navigate'
import { fill } from '../../sections/FranchiseHome/text'
import { OrderAnchor, ReadError, Skeleton, useMainRead } from '../editorial/Frame'
import { menuTotal } from '../editorial/text'
import { Section } from '../partyShoppe/Frame'
import { Row, Rows, Thumb } from './styles'
import { browseRows } from './text'

/**
 * `featured`, "Browse the menu": every category of the main store's menu as a compact row with the photo of its lead dish (a
 * category with no photo keeps its row with an empty frame) and, at the head, the menu's real count ("98 items in 13 categories").
 * The rows lead to the order flow (the menu is the store's, which the visitor chooses there); nothing is added to the cart from
 * here. No category: no section; loading is a bar of the same band; a failed read, the message with a retry.
 */
export const DealsBrowse = () => {
  const [{ language }, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const menu = useMainRead('menu')

  if (menu.loading) return <Skeleton name='featured' tone='grey' ratio='3 / 1' />
  const title = t('LANDING_DEALS_BROWSE', 'Browse the menu')
  if (menu.error) return <Section name='featured' title={title}><ReadError retry={menu.retry} /></Section>
  const rows = browseRows(menu.data)
  if (!rows.length) return null

  const path = menuPath(theme)
  // the real count, said in the singular where it is one (one item is always one category)
  const items = menuTotal(menu.data)
  const count = rows.length
  const line = items === 1
    ? t('LANDING_DEALS_MENU_COUNT_ONE', '1 item in 1 category')
    : count === 1
      ? fill(t('LANDING_DEALS_MENU_COUNT_CATEGORY', '_items_ items in 1 category'), { items })
      : fill(t('LANDING_DEALS_MENU_COUNT', '_items_ items in _count_ categories'), { items, count })
  return (
    <Section
      name='featured'
      title={title}
      action={<OrderAnchor>{line}</OrderAnchor>}
    >
      <Rows aria-label={title}>
        {rows.map((row) => (
          <li key={row.id}>
            <Row href={path} onClick={goTo(history, path)}>
              <Thumb>{row.image && <img src={row.image} alt='' loading='lazy' decoding='async' />}</Thumb>
              <b>{row.name}</b>
              <Icon name={language?.rtl ? 'chevronLeft' : 'chevronRight'} aria-hidden='true' />
            </Row>
          </li>
        ))}
      </Rows>
    </Section>
  )
}
