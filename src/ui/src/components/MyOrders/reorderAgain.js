import React, { useId, useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import loadable from '@loadable/component'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { lazyRetry } from '~/components/LazyRetry'
import { Dish, Grid, Head, Row, Section } from './reorderAgainStyles'

// The product window loads when the first dish is chosen
const ProductWindow = loadable(() => lazyRetry(() => import('./ReorderProductModal')))

/**
 * "Order again": the dishes a customer ordered before, each with an Add that opens the store's product window (the
 * same one the store menu has), so it goes to the cart with its options. It is for the orders page and for any other
 * page that offers what the customer already ordered (the favorites).
 *
 * - `products`: the dishes, each a product of an order with its store: `{ product_id, category_id, name, images,
 *   price, business: { slug, name }, businessId }` (OrderList's `products`, or `previousDishes` of ordersModel.js).
 *   Nothing is drawn without any.
 * - `onBusinessClick(business)`: where the cart is finished once the dish is added (the store).
 * - `view`: `row` (default, a title, the dishes in a row that scrolls and `onSeeAll`) or `grid` (all of them, no title).
 * - `limit`: how many dishes the row shows (8); `onSeeAll` shows its "See all" when there are more.
 * - `titleLevel`: the heading level of the title (`h2`).
 */
export const ReorderAgain = ({ products = [], onBusinessClick, view = 'row', limit = 8, onSeeAll, titleLevel = 'h2', title, ...props }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ parsePrice, optimizeImage }] = useUtils()
  const [chosen, setChosen] = useState(null)
  const rowRef = useRef(null)
  const titleId = useId()
  const Title = titleLevel

  if (!products.length) return null
  const shown = view === 'grid' ? products : products.slice(0, limit)
  const heading = title || t('ORDER_AGAIN', 'Order again')

  const scroll = (direction) => {
    const row = rowRef.current
    if (!row) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    row.scrollBy({ left: direction * (theme.rtl ? -1 : 1) * row.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' })
  }

  const dishes = shown.map((product) => {
    const image = product.images ? optimizeImage(product.images, 'h_200,c_limit') : null
    return (
      <Dish key={`${product.businessId}:${product.product_id ?? product.id}`}>
        <div className='picture'>
          {image ? <img src={image} alt='' loading='lazy' decoding='async' /> : <Icon name='image' aria-hidden='true' />}
        </div>
        <div className='body'>
          <p className='name'><bdi>{product.name}</bdi></p>
          <p className='store'><bdi>{product.business?.name}</bdi></p>
          <div className='foot'>
            {product.price != null && <span className='price'>{parsePrice(product.price)}</span>}
            <Button
              data-doc-control='reorder-again-add'
              color='neutral'
              appearance='outline'
              size='md'
              fullWidth
              aria-label={`${t('ADD', 'Add')}: ${product.name}`}
              onClick={() => setChosen(product)}
            >
              <Icon name='plusLg' aria-hidden='true' />
              {t('ADD', 'Add')}
            </Button>
          </div>
        </div>
      </Dish>
    )
  })

  const productWindow = chosen
    ? (
      <ProductWindow
        product={chosen}
        onClose={() => setChosen(null)}
        onSave={() => {
          const business = chosen.business
          setChosen(null)
          onBusinessClick && onBusinessClick(business)
        }}
      />
      )
    : null

  if (view === 'grid') {
    return (
      <>
        <Grid role='list' aria-label={heading} {...props}>{dishes}</Grid>
        {productWindow}
      </>
    )
  }

  return (
    <Section aria-labelledby={titleId} data-doc-section='reorder-again' {...props}>
      <Head>
        <Title id={titleId}>{heading}</Title>
        <div className='end'>
          {onSeeAll && products.length > 0 && (
            <Button data-doc-control='reorder-again-all' appearance='link' type='button' onClick={onSeeAll}>
              {t('ORDERS_SEE_ALL', 'See all')}
            </Button>
          )}
          <div className='arrows'>
            <Button type='button' shape='icon' color='neutral' appearance='outline' size='md' aria-label={t('PREVIOUS', 'Previous')} onClick={() => scroll(-1)}>
              <Icon name={theme.rtl ? 'chevronRight' : 'chevronLeft'} aria-hidden='true' />
            </Button>
            <Button type='button' shape='icon' color='neutral' appearance='outline' size='md' aria-label={t('NEXT', 'Next')} onClick={() => scroll(1)}>
              <Icon name={theme.rtl ? 'chevronLeft' : 'chevronRight'} aria-hidden='true' />
            </Button>
          </div>
        </div>
      </Head>
      <Row ref={rowRef} role='list' aria-label={heading}>{dishes}</Row>
      {productWindow}
    </Section>
  )
}
