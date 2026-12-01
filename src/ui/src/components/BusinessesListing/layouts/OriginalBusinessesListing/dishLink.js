import { useCallback } from 'react'
import { useEvent } from '~components/contexts/EventContext'
import { useSite } from '~components/contexts/SiteContext'
import { checkSiteUrl } from '~ui/utils'

// Where a dish of a card goes: the store open at that product. The site's `product_url_template` says how the web
// writes a product's address (the same templates the search page, the favorites and the banners read), and the page
// that listens to `go_to_page` (ListenPageChanges) turns the event into the route.
export const DEFAULT_PRODUCT_URL_TEMPLATE = '/store/:business_slug?category=:category_id&product=:product_id'
const DEFAULT_BUSINESS_URL_TEMPLATE = '/store/:business_slug'

// The ids or slugs the template asks for: a slug when the template says `_slug`, the id otherwise (as the store page
// builds the address of a product)
const productParts = (dish, template) => ({
  product: template.includes('product_slug') ? (dish.slug || dish.id) : dish.id,
  category: template.includes('category_slug') ? (dish.categorySlug || dish.categoryId) : dish.categoryId
})

/**
 * The `go_to_page` event that opens `business` at `dish` for a product address template, or null when the template is
 * not one the web knows.
 */
export const dishRedirect = ({ business, dish, productUrlTemplate, businessUrlTemplate }) => {
  const template = productUrlTemplate || DEFAULT_PRODUCT_URL_TEMPLATE
  const slug = business.slug
  const { product, category } = productParts(dish, template)
  if (template === '/store/:business_slug/:category_slug/:product_slug' || template === '/:business_slug/:category_slug/:product_slug') {
    return { page: 'product', params: { business_slug: slug, category_slug: category, product_slug: product } }
  }
  if (template.includes('/store/:category_slug/:product_slug')) {
    const businessParameter = (businessUrlTemplate || DEFAULT_BUSINESS_URL_TEMPLATE).replace('/store?', '').replace('=:business_slug', '')
    return { page: 'product', params: { category_slug: category, product_slug: product }, search: `?${businessParameter}=${slug}` }
  }
  if (template.includes('?') && template.includes('category_id') && template.includes(':business_slug')) {
    const [categoryParameter, productParameter] = template.split('?')[1].split('&').map((part) => part.split('=')[0])
    return { page: 'product', params: { business_slug: slug }, search: `?${categoryParameter}=${category}&${productParameter}=${product}` }
  }
  return null
}

/** The address the dish's link shows (to open in a new tab or copy): the template with this dish's values. */
export const dishHref = ({ business, dish, productUrlTemplate }) => {
  const template = productUrlTemplate || DEFAULT_PRODUCT_URL_TEMPLATE
  const { product, category } = productParts(dish, template)
  return template
    .replace(':business_slug', encodeURIComponent(business.slug))
    .replace(':category_slug', encodeURIComponent(category))
    .replace(':category_id', encodeURIComponent(category))
    .replace(':product_slug', encodeURIComponent(product))
    .replace(':product_id', encodeURIComponent(product))
}

/** `{ href(business, dish), open(business, dish) }` for the site's product address template. */
export const useDishLink = () => {
  const [events] = useEvent()
  const [{ site }] = useSite()
  const productUrlTemplate = checkSiteUrl(site?.product_url_template, DEFAULT_PRODUCT_URL_TEMPLATE)
  const businessUrlTemplate = checkSiteUrl(site?.business_url_template, DEFAULT_BUSINESS_URL_TEMPLATE)
  const href = useCallback((business, dish) => dishHref({ business, dish, productUrlTemplate }), [productUrlTemplate])
  const open = useCallback((business, dish) => {
    const event = dishRedirect({ business, dish, productUrlTemplate, businessUrlTemplate })
    if (event) events.emit('go_to_page', event)
  }, [events, productUrlTemplate, businessUrlTemplate])
  return { href, open }
}
