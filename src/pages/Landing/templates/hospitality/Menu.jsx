import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { goTo } from '../../chrome/navigate'
import { fill } from '../../sections/FranchiseHome/text'
import { browseRows } from '../deals/text'
import { ReadError, Skeleton, useMainRead } from '../editorial/Frame'
import { menuTotal } from '../editorial/text'
import { Section } from './Frame'
import { Cat, Cats, Lede, MenuGrid, Title } from './styles'

/**
 * `featured`, "Explore the full menu": every category of the main store's menu as a text link, in columns, with the menu's real
 * count ("98 items in 13 categories") and a button to the whole menu. The links lead to the order flow (the menu is the store's,
 * which the visitor chooses there); nothing is added to the cart from here. No category: no section; loading is a bar of the same
 * band; a failed read, the message with a retry.
 */
export const HospitalityMenu = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const menu = useMainRead('menu')

  if (menu.loading) return <Skeleton name='featured' ratio='3 / 1' />
  const title = <Title id='landing-featured-title'>{t('LANDING_HOSPITALITY_MENU_TITLE', 'Explore the full menu')}</Title>
  if (menu.error) return <Section name='featured'>{title}<ReadError retry={menu.retry} /></Section>
  const rows = browseRows(menu.data)
  if (!rows.length) return null

  const path = menuPath(theme)
  const items = menuTotal(menu.data)
  const count = rows.length
  // the real count, said in the singular where it is one (one item is always one category)
  const line = items === 1
    ? t('LANDING_DEALS_MENU_COUNT_ONE', '1 item in 1 category')
    : count === 1
      ? fill(t('LANDING_DEALS_MENU_COUNT_CATEGORY', '_items_ items in 1 category'), { items })
      : fill(t('LANDING_DEALS_MENU_COUNT', '_items_ items in _count_ categories'), { items, count })
  return (
    <Section name='featured'>
      <MenuGrid>
        <div>
          {title}
          <Lede>{`${line}. ${t('LANDING_HOSPITALITY_MENU_PICK', 'Pick a category to start your order.')}`}</Lede>
          <Button appearance='outline' color='neutral' nativeButton={false} render={<a href={path} />} onClick={goTo(history, path)}>{t('LANDING_HOSPITALITY_MENU_SEE', 'See the full menu')}</Button>
        </div>
        <Cats aria-label={t('LANDING_HOSPITALITY_MENU_TITLE', 'Explore the full menu')}>
          {rows.map((row) => <li key={row.id}><Cat href={path} onClick={goTo(history, path)}>{row.name}</Cat></li>)}
        </Cats>
      </MenuGrid>
    </Section>
  )
}
