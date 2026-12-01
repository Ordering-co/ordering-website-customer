import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { goTo } from '../../chrome/navigate'
import { fill } from '../../sections/FranchiseHome/text'
import { OrderAnchor, ReadError, Section, Skeleton, useCatering } from './Frame'
import { Tile, TileGo, TileImage, TileLabel, TileName, Tiles } from './styles'
import { menuTiles, menuTotal, tilePlan } from './text'

/**
 * `featured`, "The menu": a grid of photos, one per category of the main store's menu (the big one first, then the
 * rest as `tilePlan` lays them out), each with its name and "Explore", and "See all N items" with the menu's real total.
 * The photo of a category is its lead dish's; a category without one does not enter, nor one the catering band shows. The tiles lead to the order flow (the
 * menu is the stores', which the visitor chooses there). Nothing to show: no section; loading is a bar of the same band;
 * a failed read, the message with a retry.
 */
export const EditorialMenu = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const { menu, loading, grid } = useCatering()

  if (loading) return <Skeleton name='featured' ratio='2 / 1' />
  const title = t('LANDING_EDITORIAL_MENU_TITLE', 'The menu')
  if (menu.error) return <Section name='featured' title={title}><ReadError retry={menu.retry} /></Section>
  const tiles = menuTiles(grid)
  if (!tiles.length) return null

  const path = menuPath(theme)
  const plan = tilePlan(tiles.length)
  return (
    <Section
      name='featured'
      title={title}
      action={<OrderAnchor>{fill(t('LANDING_MENU_SEE_ALL_ITEMS', 'See all _count_ items'), { count: menuTotal(menu.data) })}</OrderAnchor>}
    >
      <Tiles>
        {tiles.map((tile, index) => (
          <Tile key={tile.id} href={path} onClick={goTo(history, path)} $kind={plan[index]}>
            <TileImage src={tile.image} alt='' loading='lazy' decoding='async' />
            <TileLabel>
              <TileName>{tile.name}</TileName>
              <TileGo>{t('LANDING_EDITORIAL_EXPLORE', 'Explore')}</TileGo>
            </TileLabel>
          </Tile>
        ))}
      </Tiles>
    </Section>
  )
}
