import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { SingleProfessionalCard } from '~ui/src/components/SingleProfessionalCard'
import { themeVisible } from '~/utils/themeVisibility'
import { FavoriteAddressNotice } from './FavoriteAddressNotice'
import { ChooseStore, DishItem, OrderItem, StoreItem } from './FavoriteRows'
import { useReorderRedirect } from './favoriteActions'
import { DISHES, ORDERS, PROFESSIONALS, STORES, openFirst } from './favoritesModel'
import { Grid, List, More } from './favoritesStyles'

const withValue = (text, key, value) => text.replace(`_${key}_`, value)

export const kindLabel = (t, kind) => ({
  [STORES]: t('FAVORITES_STORES', 'Stores'),
  [DISHES]: t('FAVORITES_DISHES', 'Dishes'),
  [ORDERS]: t('ORDERS', 'Orders'),
  [PROFESSIONALS]: t('PROFESSIONALS', 'Professionals')
})[kind]

// What the controls under a list say: the rest of what is loaded ("See all 9 dishes": the ones it opens, no more), then the
// next page of the API
const MoreControl = ({ kind, data, count, hidden, onExpand }) => {
  const [, t] = useLanguage()
  if (hidden > 0) {
    const text = kind === DISHES
      ? t('FAVORITES_SEE_ALL_DISHES', 'See all _count_ dishes')
      : t('FAVORITES_SEE_ALL_STORES', 'See all _count_ stores')
    return <More><Button appearance='outline' color='neutral' size='md' onClick={onExpand}>{withValue(text, 'count', count)}</Button></More>
  }
  if (data.hasMore) {
    return <More><Button appearance='outline' color='primary' size='md' disabled={data.loading} loading={data.loading} onClick={data.loadMore}>{t('LOAD_MORE_ITEMS', 'Load more items')}</Button></More>
  }
  return null
}

/**
 * The favorites of one kind as the page draws them: the stores as rows (open first), the dishes as a grid, the orders as rows
 * with their actions, the professionals as the cards the appointments design has. `limit` shows only that many of the stores
 * and dishes (with "See all N" for the rest, then "Load more items" while the API has more); without it, all that is loaded.
 */
export const KindList = ({ kind, data, removed, actions, hasLocation, limit = Infinity }) => {
  const theme = useTheme()
  const [expanded, setExpanded] = useState(false)
  const [choice, setChoice] = useState(null)
  useReorderRedirect({ reorderState: kind === ORDERS ? data.reorderState : null, favorites: data.items, goTo: actions.goTo })
  const items = kind === STORES ? openFirst(data.items) : data.items
  const shown = expanded ? items : items.slice(0, limit)
  const hidden = items.length - shown.length
  const control = <MoreControl kind={kind} data={data} count={items.length} hidden={hidden} onExpand={() => setExpanded(true)} />

  if (kind === DISHES) {
    return (
      <>
        <Grid>{shown.map((product) => <DishItem key={product.id} product={product} removed={removed} actions={actions} onChoose={(chosen, stores) => setChoice({ product: chosen, stores })} />)}</Grid>
        {control}
        <ChooseStore choice={choice} onClose={() => setChoice(null)} actions={actions} />
      </>
    )
  }
  return (
    <>
      {kind === STORES && !hasLocation && themeVisible(theme, 'business_card.distance') && <FavoriteAddressNotice />}
      <List>
        {shown.map((item) => {
          if (kind === STORES) return <StoreItem key={item.id} business={item} removed={removed} actions={actions} hasLocation={hasLocation} />
          if (kind === ORDERS) return <OrderItem key={item.id} order={item} removed={removed} actions={actions} reorder={data.reorder} />
          return <li key={item.id}><SingleProfessionalCard professional={item} handleUpdateProfessionals={data.update} /></li>
        })}
      </List>
      {control}
    </>
  )
}
