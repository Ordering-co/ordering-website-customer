import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { goTo } from '../../chrome/navigate'
import { useMainStore } from '../../useFranchiseStores'
import { useStoreLanding } from '../../useStoreLanding'
import { ReadError, Skeleton, useMainRead } from '../editorial/Frame'
import { Section } from './Frame'
import { CatLink, Cats, Dish, DishBody, DishName, DishPrice, DishRow, Kicker, Trio } from './styles'
import { hasPrice, trioOf } from './text'

// the most categories the chips list: the rest of the menu is one tap away behind any of them
const MAX_CATEGORIES = 14

/**
 * `featured`, "What everyone orders": three of the store's featured dishes with a photo (the big one first), each with its
 * category, its line, its price and the way into the menu, and under them the menu's categories as links. The dishes are the
 * main store's real ones; the links lead to the order flow (the menu is the store's, which the visitor chooses there), nothing
 * is added to the cart from here. No dish with a photo: no section; loading is a bar of the same band; a failed read, the
 * message with a retry.
 */
export const PartyTrio = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const [{ parsePrice }] = useUtils()
  const main = useMainStore()
  const { featured } = useStoreLanding(main.store, ['featured'])
  const menu = useMainRead('menu')

  if (main.loading || featured.loading || menu.loading) return <Skeleton name='featured' tone='grey' ratio='2 / 1' />
  const title = t('LANDING_PARTY_TRIO_TITLE', 'What everyone orders')
  if (featured.error || menu.error) {
    const failed = featured.error ? featured : menu
    return <Section name='featured' title={title} tone='cream'><ReadError retry={failed.retry} /></Section>
  }
  const dishes = trioOf(featured.data, menu.data)
  if (!dishes.length) return null

  const path = menuPath(theme)
  return (
    <Section name='featured' tone='cream' title={title} lede={t('LANDING_PARTY_TRIO_LEDE', 'Start with one and the rest of the menu is a tap away.')}>
      <Trio>
        {dishes.map((dish) => (
          <Dish key={dish.id}>
            <img src={dish.image} alt='' loading='lazy' decoding='async' />
            <DishBody>
              {dish.kicker && <Kicker>{dish.kicker}</Kicker>}
              <DishName>{dish.name}</DishName>
              {dish.description && <p>{dish.description}</p>}
              <DishRow>
                {hasPrice(dish) ? <DishPrice>{parsePrice(dish.price)}</DishPrice> : <span />}
                <Button shape='icon' color='neutral' nativeButton={false} render={<a href={path} onClick={goTo(history, path)} />} aria-label={`${t('LANDING_PARTY_ORDER_ITEM', 'Order')}: ${dish.name}`}>
                  <Icon name='plusLg' aria-hidden='true' />
                </Button>
              </DishRow>
            </DishBody>
          </Dish>
        ))}
      </Trio>
      {(menu.data || []).length > 1 && (
        <Cats aria-label={t('LANDING_PARTY_CATEGORIES', 'Menu categories')}>
          {menu.data.slice(0, MAX_CATEGORIES).map((category) => <CatLink key={category.id} href={path} onClick={goTo(history, path)}>{category.name}</CatLink>)}
        </Cats>
      )}
    </Section>
  )
}
