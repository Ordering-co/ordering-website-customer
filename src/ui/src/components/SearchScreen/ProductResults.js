import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Marked } from '~ui/src/components/BusinessListingSearch/parts/SearchField'
import { cssUrl, withValue } from '~ui/src/components/BusinessListingSearch/searchModel'
import { ProductCard, ProductGrid, ProductList, ResultsTitle } from './styles'

// One product: its card opens the store's window of the product (the same as in the menu), its «+» adds it (`results.onAdd`:
// the quick add, or that same window when there is something to choose). `tile`: the photo on top (the grouped layout).
const Product = ({ item, term, results, tile }) => {
  const [, t] = useLanguage()
  const quantity = results.quantityOf?.(item.product) ?? 0
  const label = `${item.name}: ${t('ADD_TO_CART', 'Add to cart')}${quantity > 0 ? ` (${quantity})` : ''}`
  const add = (
    <Button
      type='button'
      size='sm'
      color={quantity > 0 ? 'primary' : 'neutral'}
      shape={quantity > 0 ? 'text' : 'icon'}
      aria-label={label}
      data-doc-control='search-screen-product-add'
      onClick={() => results.onAdd(item.product)}
    >
      {quantity > 0 ? quantity : <Icon name='plusLg' aria-hidden='true' />}
    </Button>
  )
  const photo = <span className='photo' style={item.image ? { backgroundImage: cssUrl(item.image) } : undefined} aria-hidden='true'>{!item.image && <Icon name='bag' />}</span>
  return (
    <ProductCard data-tile={tile ? '' : undefined} data-doc-control='search-screen-product'>
      <span className='open'>
        <Button type='button' appearance='ghost' color='neutral' fullWidth align='start' layout='multiline' focusInset onClick={() => results.onOpen(item.product)} data-doc-control='search-screen-product-open'>
          <span className='body'>
            {photo}
            <span className='text'>
              <span className='name'><Marked text={item.name} term={term} /></span>
              {!tile && item.category && <small>{item.category}</small>}
              {!tile && item.price && <span className='price'>{item.price}</span>}
            </span>
          </span>
        </Button>
      </span>
      {tile
        ? <span className='foot'><span className='price'>{item.price}</span>{add}</span>
        : add}
    </ProductCard>
  )
}

/**
 * Every product of a store that matches `term`, inside the search screen (`found` is `results.find(term)`): the simple list
 * shows them as cards in the menu's order, the grouped one under the title and the count of each category. No limit: the
 * cards out of view are not laid out (styles.js) and `found` comes from the menu already in memory.
 */
export const ProductResults = ({ found, term, results, variant }) => {
  const [, t] = useLanguage()
  const title = found.count === 1
    ? withValue(t('SEARCH_SCREEN_PRODUCT_FOR', '1 product for “_term_”'), 'term', term)
    : withValue(withValue(t('SEARCH_SCREEN_PRODUCTS_FOR', '_count_ products for “_term_”'), 'count', found.count), 'term', term)
  return (
    <div data-doc-section='search-screen-results' data-doc-count={found.count}>
      <ResultsTitle role='status'>{title}</ResultsTitle>
      {variant === 'list'
        ? (
          <ProductList>
            {found.items.map((item) => <Product key={item.id} item={item} term={term} results={results} />)}
          </ProductList>
          )
        : found.groups.map((group) => (
          <section key={group.key} aria-label={group.title}>
            <ResultsTitle as='h3'>{group.title} · {group.items.length}</ResultsTitle>
            <ProductGrid>
              {group.items.map((item) => <Product key={item.id} item={item} term={term} results={results} tile />)}
            </ProductGrid>
          </section>
        ))}
    </div>
  )
}
