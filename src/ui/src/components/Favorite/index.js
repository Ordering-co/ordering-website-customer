import React, { useRef } from 'react'
import { useTheme } from 'styled-components'
import loadable from '@loadable/component'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { useSession } from '~components/contexts/SessionContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { lazyRetry } from '~/components/LazyRetry'
import { favoritesLocation, hasFavoritesLocation } from '~/utils/searchQueryLocation'
import { themeLayoutMode } from '~/utils/themeTokens'
import { FAVORITES_TEMPLATE_CLASSIC, favoritesTemplate } from './favoritesTemplate'
import { kindsOf } from './favoritesModel'
import { FavoriteKinds } from './FavoriteKinds'
import { FavoriteEmpty, FavoriteFailed, FavoritePartial, FavoriteSignIn, FavoriteSkeleton, isPending } from './FavoriteStates'
import { useFavoriteActions } from './favoriteActions'
import { useRemoved } from './FavoriteRows'
import { Page, Title } from './favoritesStyles'

// The two designs load when the theme asks for one (a page of its own: neither belongs in any other chunk). While one loads,
// the page's skeleton.
const designs = { fallback: <FavoriteSkeleton /> }
const ClassicFavorites = loadable(() => lazyRetry(() => import('./layouts/ClassicFavorites')), designs)
const SectionsFavorites = loadable(() => lazyRetry(() => import('./layouts/SectionsFavorites')), designs)

// What both designs show around the favorites: loading, nothing saved, nothing could be loaded, a kind that could not be
// loaded beside the ones that were
const Favorites = ({ data, kinds, design: Design, removed, actions, hasLocation, showTabs }) => {
  const all = kinds.map((kind) => data[kind])
  // The page waits for every kind before it first draws, so nothing moves under the customer's eyes; once it shows
  // favorites, asking again for one kind (Retry) does not take them away.
  const drawn = useRef(false)
  if (kinds.length === 0) return <FavoriteEmpty hearts={false} onExplore={actions.explore} />
  if (!drawn.current && all.some(isPending)) return <FavoriteSkeleton />
  const failed = all.filter((one) => one.failed)
  const retry = () => failed.forEach((one) => one.retry())
  const nothing = all.every((one) => one.items.length === 0)
  if (nothing && failed.length > 0) return <FavoriteFailed onRetry={retry} />
  if (nothing) return <FavoriteEmpty onExplore={actions.explore} />
  drawn.current = true
  return (
    <>
      {failed.length > 0 && <FavoritePartial onRetry={retry} />}
      <Design data={data} kinds={kinds} removed={removed} actions={actions} hasLocation={hasLocation} showTabs={showTabs} />
    </>
  )
}

/**
 * The favorites page (`/favorite`): the stores, dishes and orders the customer saved, in the design the theme chooses
 * (`components.favorites.base.template`: `sections`, one page, or `classic`, tabs). Each kind comes from the submodule's
 * `FavoriteList` controller; what the customer takes off stays on the page, dimmed, with Undo, until they leave it. Without a
 * session the page says why it is empty and offers the login.
 */
export const Favorite = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ auth }] = useSession()
  const [orderState] = useOrder()
  const [{ configs }] = useConfig()
  // the bar of tabs (pages.favorites section tabs): the tabs of one design, the index of the other
  const { isVisible } = usePageSections('favorites')
  const removed = useRemoved()
  const actions = useFavoriteActions()
  const template = favoritesTemplate(theme)
  const kinds = kindsOf(theme, themeLayoutMode(theme))
  const address = orderState?.options?.address?.location
  // The point the stores are asked from (the order's address, else the project's default location, else 0,0, so the API always
  // has one) and, apart, whether there is an address to show distances from: a distance from the project's default point is not
  // the customer's distance, so without an address none is shown and the page says why. The list loads once, when it mounts:
  // a new point remounts it, so the distances of the previous one are never shown for this one
  const location = favoritesLocation(address, configs)
  const Design = template === FAVORITES_TEMPLATE_CLASSIC ? ClassicFavorites : SectionsFavorites

  return (
    <Page data-doc-section='favorites' data-doc-template={template} data-doc-state={auth ? undefined : 'guest'}>
      <Title>{t('MY_FAVORITES', 'My Favorites')}</Title>
      {auth
        ? (
          <FavoriteKinds kinds={kinds} location={location}>
            {(data) => <Favorites data={data} kinds={kinds} design={Design} removed={removed} actions={actions} hasLocation={hasFavoritesLocation(address)} showTabs={isVisible('tabs')} />}
          </FavoriteKinds>
          )
        : <FavoriteSignIn />}
      {actions.preorderDialog}
    </Page>
  )
}
