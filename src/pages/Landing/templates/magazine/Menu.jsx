import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { useUtils } from '~components/contexts/UtilsContext'
import { useStoreLanding } from '../../useStoreLanding'
import { goTo } from '../../chrome/navigate'
import { OrderLink } from '../../sections/shared/OrderLink'
import { dishName, nativeLang, splitNative, titleCase } from './facts'
import { useText } from './parts'
import { useCount, useList, useLocale } from './useMagazine'
import { Band, CategoryDishes, CategoryLink, CategoryName, CategoryNative, CategoryPrice, CategoryRow, CategoryTitle, From, Headline, Leader, MenuHead, MenuList, SkeletonBlock, Wrap } from './styles'

// the dishes a section names under its title
const NAMED_DISHES = 3

const Category = ({ category, href, onNavigate, showPrice }) => {
  const t = useText()
  const locale = useLocale()
  const list = useList()
  const count = useCount()
  const [{ parsePrice }] = useUtils()
  const { latin, native } = splitNative(category.name)
  const prices = category.dishes.map((dish) => Number(dish.price)).filter((price) => price > 0)
  const from = prices.length ? Math.min(...prices) : null
  const names = category.dishes.slice(0, NAMED_DISHES).map((dish) => dishName(dish.name).title)
  const summary = count(category.count, t('LANDING_DISH_COUNT_ONE', '_count_ dish'), t('LANDING_DISH_COUNT_OTHER', '_count_ dishes'))
  let sentence = `${summary}.`
  if (names.length) {
    sentence = category.count > names.length
      ? t('LANDING_MAGAZINE_INCLUDING', '_summary_, including _names_.', { summary, names: list(names) })
      : t('LANDING_MAGAZINE_LISTED', '_summary_: _names_.', { summary, names: list(names) })
  }
  // "from _price_": the words around the price, whatever order the language puts them in
  const [before, after] = t('LANDING_FROM_PRICE', 'from _price_').split('_price_')
  return (
    <li>
      <CategoryLink href={href} onClick={onNavigate}>
        <CategoryRow>
          <CategoryTitle>
            <CategoryName data-name=''>{titleCase(latin)}</CategoryName>
            {native && <CategoryNative lang={nativeLang(native, locale) || undefined}>{native}</CategoryNative>}
          </CategoryTitle>
          {/* without the price there is nothing for the dotted leader to lead to */}
          {showPrice && <Leader aria-hidden='true' />}
          {showPrice && from !== null && <CategoryPrice><From>{before}</From>{parsePrice(from)}<From>{after}</From></CategoryPrice>}
        </CategoryRow>
        <CategoryDishes>{sentence}</CategoryDishes>
      </CategoryLink>
    </li>
  )
}

/**
 * `menu` of the magazine: the whole menu as a printed card. Each section of food with its name (the Latin one, and the
 * native one beside it, horizontal), "from" its lowest price, how many dishes and the first names; each opens the
 * menu. A store without food sections draws nothing; while it loads, the card's own place. `showPrice` false is the brand
 * home's showcase: the sections without their "from" price (each store has its own) and without the leader that led to it.
 */
export const MagazineMenu = ({ store, showPrice = true }) => {
  const t = useText()
  const theme = useTheme()
  const history = useHistory()
  const { menu } = useStoreLanding(store, ['menu'])
  const href = menuPath(theme)
  const onNavigate = goTo(history, href)

  if (menu.loading) {
    return (
      <Band id='landing-menu' data-landing-section='menu' $tone='alt' aria-busy='true'>
        <Wrap><SkeletonBlock $width='30%' /><SkeletonBlock $tall /></Wrap>
      </Band>
    )
  }
  const categories = menu.data?.filter((category) => category.count > 0)
  if (!categories?.length) return null
  return (
    <Band id='landing-menu' data-landing-section='menu' $tone='alt' aria-labelledby='landing-menu-title'>
      <Wrap>
        <MenuHead>
          <Headline id='landing-menu-title'>{t('LANDING_THE_MENU', 'The menu')}</Headline>
          <OrderLink appearance='outline' color='neutral'>{t('LANDING_OPEN_FULL_MENU', 'Open the full menu')}</OrderLink>
        </MenuHead>
        <MenuList>
          {categories.map((category) => <Category key={category.id} category={category} href={href} onNavigate={onNavigate} showPrice={showPrice} />)}
        </MenuList>
      </Wrap>
    </Band>
  )
}
