import { expect, test } from '../lib/fixtures.js'
import { syntheticCart } from '../lib/flows.js'

// the order summary of the checkout names every line of the bill in words. The API names the delivery
// tax "DELIVERY_TAX" when its dictionary has no text for it; the page showed that key. Here the cart carries it (and
// two more names the API puts on a bill), and the summary must read "Delivery tax (3%)" with the amounts of Subtotal,
// Delivery fee and Order total beside it.
//
// Safety. The whole API is the docs fixture (`complete-checkout`) with a cart this spec writes into it; the fixture's
// network guard answers every other request with a 418, and the fixture fails the test if a write went unanswered by a
// mock. The spec only reads: it never places an order and no cart is real.
const CART = 'synthetic-cart-checkout'
const API = '^/v400/en/docsmarket'

const cartWithApiNames = () => ({
  ...syntheticCart(),
  uuid: CART,
  type: 1,
  valid_preorder: true,
  paymethod_id: null,
  paymethod_data: {},
  subtotal: 21,
  discount: 0,
  subtotal_with_discount: 21,
  delivery_price: 3,
  delivery_price_with_discount: 3,
  tax: 0,
  taxes: [{
    id: null,
    name: 'DELIVERY_TAX',
    description: 'DESCRIPTION_DELIVERY_TAX',
    rate: 3,
    type: 2,
    target: 'delivery_fee',
    recipient: 'business',
    summary: { tax: 0.09, tax_after_discount: 0.09 },
    summary_base: { tax: 0.09, tax_after_discount: 0.09 }
  }],
  fees: [{ id: 77, name: 'PLATFORM_FEE', type: 'platform', fixed: 0, percentage: 2, summary: { fixed: 0, percentage: 0.42, fee: 0.42, fee_after_discount: 0.42 } }],
  offers: [],
  total: 24.51,
  balance: 24.51,
  business: { id: 8301, slug: 'synthetic-market', name: 'Synthetic Market Kitchen', address: '200 Synthetic Checkout Avenue', location: { lat: 30.2672, lng: -97.7431 }, vertical: 'food', tax_type: 2, pickup_time: '00:15', delivery_time: '00:25', configs: [] }
})

const mutate = (fixture) => {
  const route = (method, pattern) => fixture.routes.find((entry) => entry.method === method && entry.pattern === pattern)
  const cart = cartWithApiNames()
  route('GET', `${API}/order_options(?:\\?.*)?$`).response.result = { user_id: 9201, type: 1, moment: null, address: { id: 9211, address: '100 Synthetic Market Street', location: { lat: 30.2672, lng: -97.7431 } }, carts: [cart] }
  route('GET', `${API}/business/8301(?:\\?.*)?$`).response.result = {
    id: 8301,
    slug: 'synthetic-market',
    name: 'Synthetic Market Kitchen',
    address: '200 Synthetic Checkout Avenue',
    paymethods: [{ paymethod_id: 1, sandbox: true, data: {}, paymethod: { id: 1, name: 'Cash', gateway: 'cash', enabled: true } }],
    configs: [],
    schedule: [],
    today: null,
    vertical: 'food'
  }
  route('POST', `${API}/carts/change_paymethod$`).response.result = structuredClone(cart)
}

test('the order summary reads the delivery tax in words and shows the amounts of the bill', async ({ app, page }) => {
  await app.open('complete-checkout', `/checkout/${CART}`, { authenticated: true, mutate, clock: false })
  const summary = page.locator('[data-doc-section=checkout-summary]').first()
  await expect(summary).toBeVisible({ timeout: 30_000 })
  const text = await summary.innerText()

  expect(text).not.toMatch(/DELIVERY_TAX|PLATFORM_FEE|DESCRIPTION_DELIVERY_TAX/)
  expect(text).toMatch(/Subtotal\s+USD 21\.00/)
  expect(text).toMatch(/Delivery fee\s+USD 3\.00/i)
  expect(text).toMatch(/Delivery tax\s*\(3%\)\s+USD 0\.09/)
  expect(text).toMatch(/Order total\s+USD 24\.51/)

  // the fee of the collapsed "Taxes and fees" line reads in words too
  await summary.getByRole('button', { name: /Taxes and fees/ }).click()
  await expect(summary).toContainText('Platform fee')
  expect(await summary.innerText()).not.toMatch(/PLATFORM_FEE/)
})
