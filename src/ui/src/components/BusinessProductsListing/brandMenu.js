import { createContext, useContext } from 'react'

export const BrandMenuContext = createContext(null)

export const useBrandMenuDetails = () => useContext(BrandMenuContext)
export const useBrandMenu = () => Boolean(useBrandMenuDetails())

export const useMenuPrice = (parsePrice, t) => {
  const brandMenu = useBrandMenu()
  return (value) => {
    const price = parsePrice(value)
    return brandMenu && price ? t('FRANCHISE_MENU_FROM_PRICE', 'From _price_').replace('_price_', price) : price
  }
}
