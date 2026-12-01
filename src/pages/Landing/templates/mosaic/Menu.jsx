import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { goTo } from '../../chrome/navigate'
import { fill } from '../../sections/FranchiseHome/text'
import { ReadError, Skeleton, useCatering } from '../editorial/Frame'
import { Title } from '../hospitality/styles'
import { Section } from './Frame'
import { Head, Square, SquareName, Squares, TextLink } from './styles'
import { squaresOf } from './text'

/**
 * `featured`, "Explore our menu": up to four big square photos, one for each of the first categories of the main store's menu that
 * have a photo (`squaresOf`), each with its name on a pill, and a link to all the categories with the menu's real count. The
 * squares lead to the order flow (the menu is the store's, which the visitor chooses there); nothing is added to the cart. No
 * category with a photo: no section; loading is a bar of the same band; a failed read, the message with a retry.
 */
export const MosaicMenu = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const { menu, loading, grid } = useCatering()

  if (loading) return <Skeleton name='featured' ratio='3 / 1' />
  const title = <Title id='landing-featured-title'>{t('LANDING_MOSAIC_MENU_TITLE', 'Explore our menu')}</Title>
  if (menu.error) return <Section name='featured'><Head>{title}</Head><ReadError retry={menu.retry} /></Section>
  const squares = squaresOf(grid)
  if (!squares.length) return null

  const path = menuPath(theme)
  const count = (menu.data || []).filter((category) => category?.name).length
  return (
    <Section name='featured'>
      <Head>
        {title}
        <TextLink href={path} onClick={goTo(history, path)}>
          {count > 1 ? fill(t('LANDING_MOSAIC_SEE_ALL', 'See all _count_ categories'), { count }) : t('LANDING_HOSPITALITY_MENU_SEE', 'See the full menu')}
        </TextLink>
      </Head>
      <Squares $count={squares.length}>
        {squares.map((square, index) => (
          <Square key={square.id}>
            <a href={path} onClick={goTo(history, path)} aria-label={square.name}>
              <img src={square.image} alt='' loading='lazy' decoding='async' />
              <SquareName $index={index} aria-hidden='true'>{square.name}</SquareName>
            </a>
          </Square>
        ))}
      </Squares>
    </Section>
  )
}
