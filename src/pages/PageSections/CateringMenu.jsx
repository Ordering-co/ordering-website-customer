import React from 'react'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { franchiseSlug } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { useStoreEntry } from '~ui/src/components/StoreSelector/useStoreSelector'
import { useApi } from '~components/contexts/ApiContext'
import { fetchFullMenu } from '../Landing/landingReads'
import { useResource, useStoreLanding } from '../Landing/useStoreLanding'
import { cateringDishes } from '../Landing/templates/editorial/text'
import { LiveBand, LiveState, textOf, useLiveStatus, useLiveStores, useMainStoreObject } from './shared'
import { Lead, Tray, TrayFoot, TrayText, Trays } from './styles'

const TrayCard = ({ dish, prices, onAdd }) => {
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  return (
    <Tray data-catering-dish={dish.id}>
      {dish.image && <img src={dish.image} alt='' loading='lazy' decoding='async' />}
      <TrayText>
        <h3>{dish.name}</h3>
        {dish.description && <p>{dish.description}</p>}
        <TrayFoot>
          {prices && Number.isFinite(Number(dish.price)) ? <b>{parsePrice(dish.price)}</b> : <span />}
          <Button shape='icon' aria-label={`${t('ADD', 'Add')} ${dish.name}`} onClick={() => onAdd(dish)}>
            <Icon name='plusLg' aria-hidden='true' />
          </Button>
        </TrayFoot>
      </TrayText>
    </Tray>
  )
}

const Menu = ({ section, dishes, store, all }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const entry = useStoreEntry({ stores: all, franchise: franchiseSlug(theme, settings) })
  const body = textOf(section, 'body')
  return (
    <LiveBand section={section} title={textOf(section, 'title') || t('CATERING_TRAYS_TITLE', 'Party trays and packs')}>
      {body && <Lead>{body}</Lead>}
      <Trays>
        {dishes.map((dish) => (
          // "Add" opens the dish on the store's page, where the app's own product form adds it
          <TrayCard key={dish.id} dish={dish} prices={section.settings?.show_prices !== false} onAdd={(chosen) => entry.enter(store, { product: chosen })} />
        ))}
      </Trays>
      {entry.dialog}
    </LiveBand>
  )
}

/**
 * `catering_menu`: the dishes of one category of the main store's menu (`settings.category_id`), else the trays and packs the
 * catering page picks (cateringDishes), with the menu's prices unless `settings.show_prices` is false. Reads the main store's
 * `business`, `menu` and (without a category) `deals` from the home's cache (a category the menu leaves out, like combos, is read from the whole menu); without dishes it paints nothing.
 */
export const CateringMenu = ({ section }) => {
  const [ordering] = useApi()
  const categoryId = section.settings?.category_id
  const stores = useLiveStores(null)
  const main = useMainStoreObject(stores)
  const storeKey = stores.single ?? main?.id ?? null
  const landing = useStoreLanding(storeKey, categoryId == null ? ['menu', 'deals'] : ['menu'])
  const named = (categories) => (categories || []).find((category) => String(category.id) === String(categoryId))
  // the menu the home reads leaves out drinks, extras, combos and offers: a category it does not hold is looked up in the whole menu
  const business = landing.business.data
  const needFull = categoryId != null && !!landing.menu.data && !named(landing.menu.data) && !!business
  const full = useResource(needFull ? `${ordering?.root}|${storeKey}|full-menu` : null, () => fetchFullMenu(ordering, business))
  const live = useLiveStatus([stores, landing.business, landing.menu, landing.deals, full], 'page_section_catering_menu')
  if (live.status !== 'ready') return <LiveState section={section} {...live} blocks={4} />
  const dishes = categoryId == null
    ? cateringDishes(landing.menu.data, landing.deals.data)
    : ((named(landing.menu.data) || named(full.data))?.dishes || [])
  return main && dishes.length > 0 ? <Menu section={section} dishes={dishes} store={main} all={stores.data} /> : null
}
