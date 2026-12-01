import { describe, expect, it } from 'vitest'
import { dishHref, dishRedirect } from '../dishLink'

const business = { id: 7, slug: 'pizza-palace' }
const dish = { id: 55, name: 'Margherita', slug: 'margherita', categoryId: 3, categorySlug: 'pizzas' }

describe('where a dish goes: the store open at that product, as the web writes it', () => {
  it('the default address: the store with the category and the product in the query', () => {
    const event = dishRedirect({ business, dish })
    expect(event).toEqual({ page: 'product', params: { business_slug: 'pizza-palace' }, search: '?category=3&product=55' })
    expect(dishHref({ business, dish })).toBe('/store/pizza-palace?category=3&product=55')
  })

  it('the address by slugs uses the dish\'s and category\'s slugs', () => {
    const template = '/store/:business_slug/:category_slug/:product_slug'
    expect(dishRedirect({ business, dish, productUrlTemplate: template })).toEqual({
      page: 'product',
      params: { business_slug: 'pizza-palace', category_slug: 'pizzas', product_slug: 'margherita' }
    })
    expect(dishHref({ business, dish, productUrlTemplate: template })).toBe('/store/pizza-palace/pizzas/margherita')
    // a dish without a slug falls back to its id, as the store page does
    expect(dishRedirect({ business, dish: { ...dish, slug: null, categorySlug: null }, productUrlTemplate: template }).params)
      .toMatchObject({ category_slug: 3, product_slug: 55 })
  })

  it('the address with the business in the query', () => {
    const template = '/store/:category_slug/:product_slug?store=:business_slug'
    expect(dishRedirect({ business, dish, productUrlTemplate: template, businessUrlTemplate: '/store?store=:business_slug' })).toEqual({
      page: 'product',
      params: { category_slug: 'pizzas', product_slug: 'margherita' },
      search: '?store=pizza-palace'
    })
  })

  it('a site\'s own query names are kept', () => {
    expect(dishRedirect({ business, dish, productUrlTemplate: '/:business_slug?cat=:category_id&item=:product_id' }))
      .toEqual({ page: 'product', params: { business_slug: 'pizza-palace' }, search: '?cat=3&item=55' })
  })

  it('an address the web does not know opens nothing', () => {
    expect(dishRedirect({ business, dish, productUrlTemplate: '/somewhere/:other' })).toBeNull()
  })
})
