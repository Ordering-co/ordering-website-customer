import React from 'react'
import { useTheme } from 'styled-components'
import { useHistory } from 'react-router-dom'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Icon } from '~ui/src/design-system/components/Icon'
import { menuPath } from '~/utils/siteSettings'
import { pickLeadDish } from '../../landingReads'
import { useStoreLanding } from '../../useStoreLanding'
import { OrderLink } from '../../sections/shared/OrderLink'
import { goTo } from '../../chrome/navigate'
import { DishCard } from '../shared/DishCard'
import { ClassicSection, ClassicSkeleton } from './Frame'
import { HeadLink } from './frameStyles'
import { featuredLayouts } from './dishGrid'
import { Cell, Dishes, LeadCell, MenuTile, MenuTileCta, MenuTileTitle, TileCell } from './dishStyles'

// the lead first, the others as they come
export const leadFirst = (dishes) => {
  const lead = pickLeadDish(dishes)
  return lead ? [lead, ...dishes.filter((dish) => dish !== lead)] : []
}

/**
 * The featured dishes of the classic design: the lead dish (the first main one: its price is at or above the median,
 * never a side) large, the others and a card to the whole menu ("See all N dishes" once the menu is read), in a grid
 * with no empty cell for any number of dishes (dishGrid.js). A store that flagged none gets the dishes the page
 * picks (landingReads), and then the lead goes first; when it flagged some, its order is kept (`featured.auto` is
 * false: the hook says so when it can). Nothing to show, or its read failed: no section. `showPrice` false is the brand
 * home's showcase: the dishes without their price (the prices are each store's).
 */
export const ClassicFeatured = ({ store, showPrice = true }) => {
  const { featured, menu } = useStoreLanding(store, ['featured', 'menu'])
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  if (featured.loading) return <ClassicSkeleton name='featured' items={4} ratio='1' />
  if (!featured.data?.length) return null

  const path = menuPath(theme)
  const dishes = featured.auto === false ? featured.data : leadFirst(featured.data)
  const [lead, ...rest] = dishes
  const layouts = featuredLayouts(dishes.length)
  // how many dishes the menu has, once it is read; the card says "View menu" until then and when it cannot be read
  const total = (menu.data || []).reduce((sum, category) => sum + category.count, 0)
  return (
    <ClassicSection
      name='featured'
      title={t('LANDING_FEATURED_DISHES', 'Featured dishes')}
      action={<HeadLink><OrderLink appearance='link'>{t('LANDING_SEE_FULL_MENU', 'See the full menu')}<Icon name='arrowRight' /></OrderLink></HeadLink>}
    >
      <Dishes>
        <LeadCell key={lead.id} $layouts={layouts}><DishCard dish={lead} variant='large' showPrice={showPrice} /></LeadCell>
        {rest.map((dish) => <Cell key={dish.id}><DishCard dish={dish} showPrice={showPrice} /></Cell>)}
        <TileCell $layouts={layouts}>
          <MenuTile href={path} onClick={goTo(history, path)}>
            <MenuTileTitle>{t('LANDING_SEE_FULL_MENU', 'See the full menu')}</MenuTileTitle>
            <MenuTileCta>
              {total > 0 ? t('LANDING_SEE_ALL_DISHES', 'See all _count_ dishes').replace('_count_', total) : t('LANDING_VIEW_MENU', 'View menu')}
              <Icon name='arrowRight' />
            </MenuTileCta>
          </MenuTile>
        </TileCell>
      </Dishes>
    </ClassicSection>
  )
}
