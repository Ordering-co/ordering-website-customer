import { matchesTerm, normalizeText } from '~ui/src/components/SearchScreen/match'

/**
 * What the product search of a store finds: the products of the whole menu (`business.categories`, with
 * their subcategories; the products on screen when the menu does not carry them) whose name or description holds the term,
 * as the store's controller filters them. A store that searches on the API (`lazy_load_products_recommended`) has only part
 * of its menu here: no count, the API answers the search.
 *
 * Each product is found once: by its id, and by its name and price when the menu repeats a dish under another id (a store
 * that copies its featured dishes into «Featured items» or «Save on…» categories): the copy of the later category stays,
 * which is the dish's own category.
 */

// the products of the menu, each with the name of its category (the nearest one that carries it)
export const menuEntries = (business, onScreen = []) => {
  const byId = new Map()
  const names = new Map()
  const collect = (categories) => (categories || []).forEach((category) => {
    if (category?.id != null) names.set(category.id, category.name)
    ;(category?.products || []).forEach((product) => {
      if (product?.id != null) byId.set(product.id, { product, category: category.name })
    })
    collect(category?.subcategories)
  })
  collect(business?.categories)
  const entries = byId.size
    ? [...byId.values()]
    : (onScreen || []).filter((product) => product?.id != null).map((product) => ({ product, category: names.get(product.category_id) ?? null }))
  // the same dish under another id: the later one (its own category, after the featured ones) is the one found
  const dishes = new Map()
  entries.forEach((entry, index) => dishes.set(`${normalizeText(entry.product.name)}|${entry.product.price}`, index))
  const seen = new Set()
  return entries.filter((entry, index) => {
    const key = `${normalizeText(entry.product.name)}|${entry.product.price}`
    if (dishes.get(key) !== index || seen.has(entry.product.id)) return false
    seen.add(entry.product.id)
    return true
  })
}

export const menuProducts = (business, onScreen = []) => menuEntries(business, onScreen).map((entry) => entry.product)

export const productMatches = (product, term) => matchesTerm(product?.name, term) || matchesTerm(product?.description, term)

/** The units in a cart: the sum of its lines' quantities. */
export const cartCount = (cart) => (cart?.products || []).reduce((sum, line) => sum + (Number(line?.quantity) || 0), 0)

/**
 * The props of the product search screen and field of a store: the suggestions and count the other searches use, and
 * `results`, which makes the screen show every product that matches inside itself (SearchScreen, `results`):
 * `find(term)` → `{ count, groups: [{ key, title, items }] }` in the menu's order (each item `{ id, product, name,
 * price, image, category }`), `onOpen(product)` and `onAdd(product)` (the store's own: the product's window, or the
 * quick add), `cart` (the units, the total and `onOpen` of the store's cart) when there is one, and `live`: the
 * store loads its whole menu, so a term can filter the menu behind it while it is typed.
 */
export const productSearchProps = ({ business, products, parsePrice, t, optimizeImage, onProductClick, onProductAdd, currentCart, onViewCart }) => {
  const menu = menuEntries(business, products)
  const lazy = !!business?.lazy_load_products_recommended
  const itemOf = ({ product, category }) => ({
    id: product.id,
    product,
    name: product.name,
    price: parsePrice ? parsePrice(product.price) : undefined,
    image: product.images ? (optimizeImage ? optimizeImage(product.images, 'h_200,c_limit') : product.images) : undefined,
    category
  })
  const find = (term) => {
    const found = menu.filter((entry) => productMatches(entry.product, term)).map(itemOf)
    const groups = []
    const index = new Map()
    found.forEach((item) => {
      const key = item.category ?? ''
      if (!index.has(key)) {
        index.set(key, { key, title: item.category || t('PRODUCTS', 'Products'), items: [] })
        groups.push(index.get(key))
      }
      index.get(key).items.push(item)
    })
    return { count: found.length, groups, items: found }
  }
  const units = cartCount(currentCart)
  return {
    scope: business?.id ? `products:${business.id}` : 'products',
    title: t('SEARCH_PRODUCTS', 'Search Products'),
    suggest: (term) => [{
      title: t('PRODUCTS', 'Products'),
      items: find(term).items.filter((item) => matchesTerm(item.name, term)).map((item) => ({
        key: item.id,
        label: item.name,
        sub: item.price,
        image: item.image,
        icon: 'bag',
        term: item.name,
        // the product's own window, as a click on it in the menu
        ...(onProductClick && { onSelect: () => onProductClick(item.product) })
      }))
    }],
    count: lazy ? undefined : (term) => find(term).count,
    ...(onProductClick && {
      results: {
        find,
        live: !lazy,
        onOpen: onProductClick,
        onAdd: onProductAdd || onProductClick,
        quantityOf: (product) => (currentCart?.products ?? []).reduce((total, line) => total + (line?.id === product?.id ? Number(line?.quantity) || 0 : 0), 0),
        cart: units > 0 ? { count: units, total: parsePrice ? parsePrice(currentCart?.total) : undefined, onOpen: onViewCart } : null
      }
    })
  }
}
