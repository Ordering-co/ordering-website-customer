import { themeStorePath } from '~/utils/singleStore'

/** The cart API only shares an ID under shared_menu. Verify that exact product
 * in the destination's active menu before routing or adding it there. The
 * storefront cannot read the private keys that other strategies may need. */
export const readSharedDestinationProduct = async ({ ordering, franchiseId, store, product, type, moment, signal }) => {
  const category = product.category_id ?? product.category?.id
  if (signal?.aborted || !franchiseId || !category || !product.id) return null
  const { content: franchise } = await ordering.get(`franchises/${encodeURIComponent(franchiseId)}`, {
    query: { params: 'id,product_matching' }, json: true
  })
  if (signal?.aborted || franchise?.error || franchise?.result?.product_matching !== 'shared_menu') return null
  const timestamp = moment && Date.parse(`${moment.replace(' ', 'T')}Z`) / 1000
  const { content } = await ordering.businesses(store.id).categories(category).products(product.id).parameters({
    type,
    moment: moment || null,
    version: 'v2',
    ...(timestamp ? { timestamp } : {})
  }).get()
  const destination = content?.result
  return !content?.error && String(destination?.id) === String(product.id) && String(destination?.category_id) === String(category)
    ? destination
    : null
}

/** Give the destination listing a verified product to load, or name the
 * request so the visitor can choose from the destination catalog themselves. */
export const destinationProductLocation = ({ theme, site, store, requested, product }) => {
  const [pathname, search] = themeStorePath(theme, site, store.slug).split('?')
  return {
    pathname,
    search,
    state: product
      ? { franchiseProductTarget: { businessSlug: store.slug, categoryId: product.category_id, productId: product.id } }
      : { franchiseRequestedProduct: { businessSlug: store.slug, name: requested.name } }
  }
}

export const canQuickAddDestinationProduct = (product) => product?.type !== 'service' &&
  !product?.weight && !product?.inventoried && (product?.minimum_per_order ?? 1) <= 1 &&
  Array.isArray(product?.extras) && !product.extras.length && !Object.keys(product.ingredients || {}).length
