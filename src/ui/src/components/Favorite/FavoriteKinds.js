import React, { useMemo } from 'react'
import { useTheme } from 'styled-components'
import { FavoriteList as FavoriteListController } from '~components/components/FavoriteList'
import { singleStoreFavorites, singleStoreSlug } from '~/utils/singleStore'
import settings from '~/config'
import { FAVORITES_PAGE_SIZE, SOURCES, STORES } from './favoritesModel'

const PAGING = { initialPage: 1, pageSize: FAVORITES_PAGE_SIZE, controlType: 'infinity' }

// What the submodule's controller of one kind hands over, as the designs read it: the favorites (those of the single
// store on a single store site), whether it is loading or failed, the API's total and the way to ask for more, to try
// again, to take one off the list, and the reorder of the submodule (orders).
const Collect = (props) => {
  const { kind, favoriteList, pagination, getFavoriteList, handleUpdateFavoriteList, handleReorder, reorderState, render } = props
  const theme = useTheme()
  const slug = singleStoreSlug(theme, settings)
  const items = useMemo(() => singleStoreFavorites(favoriteList.favorites, SOURCES[kind].single, slug) || [], [favoriteList.favorites, kind, slug])
  const hasMore = !!pagination?.totalPages && pagination.currentPage < pagination.totalPages
  return render({
    kind,
    items,
    loading: !!favoriteList.loading,
    // a failed request with nothing listed is a state of its own (never the API's raw text)
    failed: !favoriteList.loading && favoriteList.error?.length > 0 && items.length === 0,
    total: pagination?.total,
    hasMore,
    loadMore: () => getFavoriteList(pagination.currentPage + 1),
    retry: () => getFavoriteList(1),
    update: handleUpdateFavoriteList,
    reorder: handleReorder,
    reorderState
  })
}

/**
 * Loads each kind of favorite with the submodule's `FavoriteList` controller (one request each, in parallel) and calls
 * `children({ stores, dishes, orders, professionals })` with what each handed over (`Collect`). The favorite stores are asked
 * for their distance from `location` ("lat,lng"): a new point remounts them, so the distances of the previous one are never
 * shown for this one .
 */
export const FavoriteKinds = ({ kinds, location, children }) => {
  const level = (index, acc) => {
    if (index === kinds.length) return children(acc)
    const kind = kinds[index]
    return (
      <FavoriteListController
        key={kind === STORES ? `${kind}:${location}` : kind}
        {...SOURCES[kind]}
        kind={kind}
        location={kind === STORES ? location : undefined}
        paginationSettings={PAGING}
        enableLoadingAtRender
        UIComponent={Collect}
        render={(data) => level(index + 1, { ...acc, [kind]: data })}
      />
    )
  }
  return level(0, {})
}
