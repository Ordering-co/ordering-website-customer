import React, { useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { goTo } from '../../chrome/navigate'
import { fill } from '../../sections/FranchiseHome/text'
import { ReadError, Skeleton, useMainRead } from '../editorial/Frame'
import { menuTotal } from '../editorial/text'
import { browseRows } from '../deals/text'
import { Section } from '../neighborhood/Frame'
import { Count } from '../neighborhood/styles'
import { Cat, Cats, Circle } from './styles'
import { initialOf } from './text'

// one ring for every category: the awning's three colors in turn meant nothing (the accent is the brand's)
const RINGS = ['primary']

// the category's photo cut round; with no photo (or one that does not load) its first letter, so the ring is never empty
const Round = ({ row, ring }) => {
  const [failed, setFailed] = useState(false)
  return (
    <Circle data-circle='' $ring={ring} aria-hidden='true'>
      {row.image && !failed ? <img src={row.image} alt='' loading='lazy' decoding='async' onError={() => setFailed(true)} /> : initialOf(row.name)}
    </Circle>
  )
}

/**
 * `featured`, "What are you craving?": every category of the main store's menu as a round photo ringed in one of the awning's colors
 * with its name under it (a category with no photo is drawn with its first letter), and at the head the menu's real count. The
 * circles lead to the order flow (the menu is the store's, which the visitor chooses there); nothing is added to the cart from here.
 * No category: no section; loading is a bar of the same band; a failed read, the message with a retry.
 */
export const DaypartMenu = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const menu = useMainRead('menu')

  if (menu.loading) return <Skeleton name='featured' tone='grey' ratio='3 / 1' />
  const title = t('LANDING_DAYPART_MENU_TITLE', 'What are you craving?')
  if (menu.error) return <Section name='featured' title={title}><ReadError retry={menu.retry} /></Section>
  const rows = browseRows(menu.data)
  if (!rows.length) return null

  const path = menuPath(theme)
  const items = menuTotal(menu.data)
  // the count is said only where it is more than one of each
  const line = items > 1 && rows.length > 1 ? fill(t('LANDING_DEALS_MENU_COUNT', '_items_ items in _count_ categories'), { items, count: rows.length }) : ''
  return (
    <Section name='featured' title={title} action={line && <Count>{line}</Count>}>
      <Cats aria-label={title}>
        {rows.map((row, index) => (
          <li key={row.id}>
            <Cat href={path} onClick={goTo(history, path)}>
              <Round row={row} ring={RINGS[index % RINGS.length]} />
              {row.name}
            </Cat>
          </li>
        ))}
      </Cats>
    </Section>
  )
}
