import React from 'react'
import { useTheme } from 'styled-components'
import { useHistory } from 'react-router-dom'
import { useUtils } from '~components/contexts/UtilsContext'
import { Icon } from '~ui/src/design-system/components/Icon'
import { menuPath } from '~/utils/siteSettings'
import { Add, Body, Description, DishLink, Initial, Name, Photo, Price, Thumb } from './dishCardStyles'

const PLAIN_CLICK = (event) => !event.defaultPrevented && event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)

export const DISH_CARD_VARIANTS = ['normal', 'large', 'row']

/**
 * A dish of the home page: its photo (in a box of a fixed shape, so the page does not move when it loads), name,
 * price in the project's currency and, when asked, its description. The whole card is one link, to the menu
 * (`menuPath(theme)`, `/order` on a full website) unless `href` says another place; a plain click navigates inside
 * the app and a modified one is left to the browser. Put it in an `li`: the card is the link only.
 *
 * Variants: `normal` (photo above, name and price), `large` (a wide photo and the description: the lead dish of a
 * page) and `row` (text at the start, a small photo at the end with a "+" in its corner: the menu's list).
 * @param {object} props
 * @param {{ id: number, name: string, description?: string, price: number, image?: string }} props.dish a dish of landingReads
 * @param {'normal'|'large'|'row'} [props.variant]
 * @param {boolean} [props.description] show the description (by default `large` and `row` do, `normal` does not)
 * @param {string} [props.href] where the card leads
 * @param {boolean} [props.showPrice] false leaves the price out (the brand home's showcase: prices are each store's)
 */
export const DishCard = ({ dish, variant = 'normal', description, href, showPrice = true, ...rest }) => {
  const theme = useTheme()
  const history = useHistory()
  const [{ parsePrice }] = useUtils()
  const kind = DISH_CARD_VARIANTS.includes(variant) ? variant : 'normal'
  const path = href || menuPath(theme)
  const text = String(dish.description || '').trim()
  const showDescription = !!text && (description ?? kind !== 'normal')
  const onClick = (event) => {
    if (!PLAIN_CLICK(event) || /^(https?:)?\/\//.test(path)) return
    event.preventDefault()
    history.push(path)
  }
  const photo = (
    <Photo $variant={kind}>
      {dish.image ? <img src={dish.image} alt='' loading='lazy' decoding='async' /> : <Initial aria-hidden='true'>{String(dish.name || '').trim().charAt(0)}</Initial>}
    </Photo>
  )
  return (
    <DishLink {...rest} href={path} onClick={onClick} $variant={kind}>
      {kind !== 'row' && photo}
      <Body $variant={kind}>
        <Name $variant={kind}>{dish.name}</Name>
        {showPrice && Number.isFinite(Number(dish.price)) && <Price $variant={kind}>{parsePrice(dish.price)}</Price>}
        {showDescription && <Description $variant={kind}>{text}</Description>}
      </Body>
      {kind === 'row' && <Thumb>{photo}<Add aria-hidden='true'><Icon name='plusLg' /></Add></Thumb>}
    </DishLink>
  )
}
