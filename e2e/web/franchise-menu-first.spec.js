import { expect, test } from '../lib/fixtures.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'
import { assertWebSocketIsolation } from '../docs/lib/network.js'
import { syntheticCart } from '../lib/flows.js'

const API = '^/v400/en/docsmarket'
const FRANCHISE = 9001
const MAIN_ID = 8301
const BRANCH_ID = 8302
const MAIN_SLUG = 'synthetic-market'
const BRANCH_SLUG = 'synthetic-branch'
const SOURCE = '00000000-0000-4000-8000-000000008301'
const DESTINATION = '00000000-0000-4000-8000-000000008302'
const TRANSFER_PATH = `/carts/${SOURCE}/change_business`
const MENU_PRODUCT = 'Synthetic Market Bowl'
const UNAVAILABLE_PRODUCT = 'Fixture Jardín Bowl'
const PRICE_AT_BRANCH = 17.75
const THEME_BACKGROUNDS = { cafe: 'rgb(243, 246, 244)', grill: 'rgb(27, 21, 19)' }
const readPattern = (path) => `${API}${path}(?:\\?.*)?$`
const addPattern = `${API}/carts/add_product$`
const ok = (result) => ({ error: false, result })
const schedule = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] }))
const blockExternalTraffic = async (context) => {
  await context.route('**/*', (route) => {
    const request = route.request()
    return request.method() === 'GET' && new URL(request.url()).origin === APP_ORIGIN
      ? route.continue()
      : route.abort()
  })
  await context.routeWebSocket((url) => url.origin !== APP_ORIGIN.replace(/^http/, 'ws'), (socket) => socket.close())
}

test.beforeEach(async ({ context }) => { await blockExternalTraffic(context) })

let themes
test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'block' })
  try {
    await blockExternalTraffic(context)
    const page = await context.newPage()
    await page.route(`${APP_ORIGIN}/__franchise-test-themes`, (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Franchise test themes</title>'
    }))
    await page.goto(`${APP_ORIGIN}/__franchise-test-themes`)
    themes = await page.evaluate(async (modulePath) => {
      const module = await import(modulePath)
      return module.THEME_ENVELOPES
    }, '/src/ui/src/design-system/preview/themes.js')
  } finally {
    await context.close()
  }
})

const row = (product, lineId, price = product.price) => ({
  ...product,
  price,
  line_id: lineId,
  code: `FIXTURE-LINE-${lineId}`,
  quantity: 1,
  balance: 1,
  unitTotal: price,
  total: price,
  valid: true,
  valid_menu: true,
  valid_quantity: true,
  valid_minimum: true,
  valid_maximum: true,
  ingredients: {},
  options: {}
})

const cartFor = (uuid, business, products, type) => {
  const total = products.reduce((sum, product) => sum + product.total, 0)
  const base = syntheticCart()
  return {
    ...base,
    uuid,
    business_id: business.id,
    business: { ...base.business, ...business },
    products,
    type,
    subtotal: total,
    subtotal_with_discount: total,
    discount: 0,
    total,
    balance: total,
    minimum: 0,
    valid: true,
    valid_address: true,
    valid_preorder: true,
    valid_maximum: true
  }
}

const scenario = (app, settings) => (fixture) => {
  const { theme, mode, transferError, networkFailure, guest, quickAdd, pickupOnly, mainClosed, ambiguousAdd, guestAddressRetry, orderReadFailure, reconciledTransfer, matchingProductIds, remoteTransfer, showExtras, experience = 'ordering_only', template = 'menu_index_no_cart', productCount = 1, existingCart = false } = settings
  const themeEnvelope = structuredClone(themes[theme])
  Object.assign(themeEnvelope.values, {
    site: { ...themeEnvelope.values.site, mode: 'franchise', franchise_store_choice: mode, experience, main_store: MAIN_ID, franchise_id: FRANCHISE, name: 'Fixture Franchise' }
  })
  themeEnvelope.values.components ??= {}
  themeEnvelope.values.components.store_selector = { ...themeEnvelope.values.components.store_selector, base: { layout: 'cards' } }
  themeEnvelope.values.components.store_page = { ...themeEnvelope.values.components.store_page, base: { template } }
  fixture.firstLoad.theme = themeEnvelope

  const route = (method, pattern) => fixture.routes.find((entry) => entry.method === method && entry.pattern === pattern)
  if (quickAdd) fixture.firstLoad.configs.add_product_with_one_click.value = '1'
  if (guest || guestAddressRetry) {
    const guestFields = { guest_id: 4242, name: '', lastname: '', email: '', cellphone: '' }
    Object.assign(fixture.authSession.user, guestFields)
    Object.assign(route('GET', readPattern('/users/9201')).response.result, guestFields)
  }
  const orderRoute = route('GET', readPattern('/order_options'))
  const options = orderRoute.response.result
  const savedAddress = options.address
  const outOfZone = transferError === 'cart.out_of_zone'
  const occupied = transferError === 'cart.destination_occupied'
  options.type = outOfZone || pickupOnly || guestAddressRetry ? 1 : 2
  const localAddress = { ...savedAddress }
  if (guestAddressRetry) delete localAddress.id
  fixture.localStorage.options = JSON.stringify({ type: options.type, address: localAddress })

  const original = route('GET', readPattern(`/business/${MAIN_SLUG}`)).response.result
  const [first, second] = original.categories[0].products
  if (showExtras) {
    const customProduct = fixture.routes.find(({ method, pattern }) => method === 'GET' && pattern.includes('synthetic-custom-bowl')).response.result
    original.categories[0].products.push(customProduct)
  }
  const stores = [
    { id: MAIN_ID, slug: MAIN_SLUG, name: 'Fixture Franchise Main', location: { lat: 30.2672, lng: -97.7431 } },
    { id: BRANCH_ID, slug: BRANCH_SLUG, name: 'Fixture Franchise Branch', location: { lat: 30.2674, lng: -97.7433 } }
  ].map((store) => ({
    ...store,
    franchise_id: FRANCHISE,
    address: `${store.id} Synthetic Market Street`,
    open: true,
    enabled: true,
    online_ordering: true,
    schedule,
    timezone: 'America/Chicago'
  }))
  const [main, branch] = stores
  if (mainClosed) {
    main.open = false
    main.schedule = schedule.map(() => ({ enabled: false, lapses: [] }))
  }
  const branchProduct = { ...first, id: mainClosed || matchingProductIds ? first.id : 9321, business_id: BRANCH_ID, price: PRICE_AT_BRANCH, ingredients: [] }
  const branchMenu = structuredClone(original.categories)
  branchMenu[0].products = [branchProduct]
  Object.assign(original, main)
  const branchBusiness = { ...original, ...branch, categories: branchMenu }
  const firstLine = row(first, 5101)
  const secondLine = row(second, 5102)
  const sourceCarts = [
    cartFor(SOURCE, main, [firstLine], options.type),
    {
      ...cartFor(SOURCE, main, [firstLine, secondLine], options.type),
      offers: [{ id: 7191, coupon: 'FIXTURE-OFFER' }],
      wallets: [{ id: 7192, name: 'Fixture wallet' }],
      driver_tip: 2
    }
  ].slice(0, productCount)
  const repricedLine = row(branchProduct, 6101)
  const branchCart = cartFor(DESTINATION, branch, [repricedLine], pickupOnly ? 2 : options.type)
  const transferResult = {
    cart: branchCart,
    unavailable: productCount === 2 ? [{ line_id: secondLine.line_id, product_id: secondLine.id, reason: 'not_found' }] : [],
    discarded: {
      offers: productCount === 2 ? [{ id: 7191, reason: 'unavailable' }] : [],
      wallets: productCount === 2 ? [{ id: 7192, reason: 'unavailable' }] : [],
      context: productCount === 2 ? [{ field: 'driver_tip', reason: 'requires_reselection' }] : []
    }
  }
  const transferResponse = ok(transferResult)
  const rejection = { error: true, result: ['Fixture provider text'], error_codes: [transferError] }

  // The app still performs each write. All replies come from this browser's fixtures.
  fixture.routes = fixture.routes.filter(({ pattern }) => !pattern.endsWith('/place$'))
  const add = route('POST', addPattern)
  add.responseSequence = mainClosed ? [ok(branchCart)] : sourceCarts.map(ok)
  add.assert = { count: productCount }
  if (ambiguousAdd) add.transport = { abortSequence: [true] }
  const currentOrder = () => {
    const added = existingCart ? productCount : writes(app, '/carts/add_product').length
    const transferred = !outOfZone && !occupied && transferWrites(app).length > (transferError || networkFailure ? 1 : 0)
    const recovered = remoteTransfer?.committed || (reconciledTransfer && transferWrites(app).length > 0)
    const addedCart = mainClosed ? !ambiguousAdd && added > 0 ? branchCart : null : sourceCarts[Math.min(added, productCount) - 1]
    const latest = transferred || recovered ? branchCart : addedCart
    const pickupSaved = pickupOnly && app.requestLog.matched.some(({ method, pattern, body }) => method === 'PUT' && pattern === orderRoute.pattern && body?.type === 2)
    const type = pickupSaved ? 2 : options.type
    const carts = latest ? [{ ...latest, type }] : []
    if (occupied) carts.push(branchCart)
    const address = guestAddressRetry && writes(app, '/users/9201/addresses').length < 2 ? null : savedAddress
    return ok({ ...options, address, type, carts })
  }
  Object.defineProperty(orderRoute, 'response', {
    get: currentOrder
  })
  if (orderReadFailure) orderRoute.transport = { abortSequence: [true] }
  if (pickupOnly || guestAddressRetry) {
    const saveOptions = route('PUT', orderRoute.pattern)
    Object.defineProperty(saveOptions, 'response', { get: currentOrder })
    if (pickupOnly) saveOptions.transport = { delayMs: 350 }
  }
  const businessDetails = route('GET', readPattern(`/business/${MAIN_ID}`))
  Object.assign(businessDetails.response.result, main)

  const read = (path, result) => ({ method: 'GET', pattern: readPattern(path), response: ok(result) })
  const listing = (path, result) => ({ ...read(path, result), response: { ...ok(result), pagination: { total: result.length, total_pages: 1, current_page: 1 } } })
  const saveAddress = { method: 'POST', pattern: `${API}/users/9201/addresses$`, response: ok(savedAddress) }
  if (guestAddressRetry) {
    fixture.routes.unshift(read('/users/9201/addresses', []))
    saveAddress.responseSequence = [{ error: true, result: ['Fixture address save was rejected'] }, ok(savedAddress)]
    saveAddress.transport = { statusSequence: [400] }
  }
  fixture.routes.unshift(
    read(`/franchises/${FRANCHISE}`, { id: FRANCHISE, name: 'Fixture Franchise', enabled: true, product_matching: 'shared_menu' }),
    listing(`/franchises/${FRANCHISE}/businesses`, stores),
    listing('/businesses', pickupOnly ? [main] : stores),
    read(`/business/${BRANCH_SLUG}`, branchBusiness),
    read(`/business/${BRANCH_ID}`, branchBusiness),
    read(`/business/(?:${BRANCH_ID}|${BRANCH_SLUG})/categories/(?:${first.category_id}|${first.category.slug})/products/(?:${branchProduct.id}|${branchProduct.slug})`, branchProduct),
    saveAddress,
    read(`/carts/${SOURCE}`, sourceCarts.at(-1)),
    read(`/carts/${DESTINATION}`, branchCart),
    read(`/carts/(?:${SOURCE}|${DESTINATION})/upselling`, []),
    {
      method: 'POST',
      pattern: `${API}${TRANSFER_PATH}$`,
      response: transferResponse,
      ...(transferError && {
        responseSequence: outOfZone || occupied ? [rejection] : [rejection, transferResponse],
        transport: { statusSequence: [400] }
      }),
      ...((networkFailure || reconciledTransfer) && { transport: { abortSequence: [true] } })
    }
  )
}

const section = (page, name) => page.locator(`[data-doc-section="${name}"]`)
const control = (page, name) => page.locator(`[data-doc-control="${name}"]`)
const menu = (page) => section(page, 'business-menu-header').first()
const selector = (page) => section(page, 'franchise-cart-selector')
const storeAction = (scope, id) => control(scope.locator(`[data-store-id="${id}"]`), 'store-selector-order')
const writes = (app, suffix) => app.requestLog.matched.filter((entry) => entry.method === 'POST' && entry.url.endsWith(suffix))
const transferWrites = (app) => writes(app, TRANSFER_PATH)

const open = async (app, settings) => {
  const route = settings.entryPath || (settings.fromCheckout ? `/checkout/${SOURCE}` : settings.experience === 'full_website' ? '/order' : '/')
  await app.open('complete-checkout', route, { authenticated: true, mutate: scenario(app, { ...settings, existingCart: settings.existingCart || settings.fromCheckout }) })
  await assertWebSocketIsolation(app.page)
  const cookieNotice = app.page.getByRole('button', { name: 'Reject all', exact: true })
  if (await cookieNotice.isVisible()) await cookieNotice.click()
}

const addProduct = async (app, name, count, productId, { quickAdd = false } = {}) => {
  await app.page.getByText(name, { exact: true }).first().click()
  if (!quickAdd) await control(app.page, 'add-product-to-cart').click()
  await expect.poll(() => writes(app, '/carts/add_product')).toHaveLength(count)
  const { body } = writes(app, '/carts/add_product').at(-1)
  expect(body.business_id).toBe(MAIN_ID)
  expect(JSON.parse(body.product)).toMatchObject({ id: productId, quantity: 1 })
}

for (const theme of ['defaults', 'cafe', 'grill']) {
  test(`menu_first carries compatible products to the branch at its price and shows what was lost (${theme})`, async ({ page, app }) => {
    await open(app, { mode: 'menu_first', theme, experience: theme === 'grill' ? 'full_website' : 'ordering_only', productCount: 2 })
    await expect(menu(page)).toBeVisible()
    if (THEME_BACKGROUNDS[theme]) await expect(page.locator('body')).toHaveCSS('background-color', THEME_BACKGROUNDS[theme])
    await expect(page.getByText(/from.*12\.50/i).first()).toBeVisible()

    await addProduct(app, MENU_PRODUCT, 1, 8321)
    await expect(selector(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(selector(page)).toBeHidden()
    await addProduct(app, UNAVAILABLE_PRODUCT, 2, 8322)
    await expect(selector(page)).toBeVisible()
    await expect(section(selector(page), 'store-selector')).toHaveAttribute('data-layout', 'cards')
    await app.check('franchise selector', { header: false, autocomplete: false })

    await storeAction(selector(page), BRANCH_ID).click()
    await expect.poll(() => transferWrites(app).map(({ body }) => body)).toEqual([{ business_id: BRANCH_ID }])
    await expect(page).toHaveURL(new RegExp(`/store/${BRANCH_SLUG}(?:[?#]|$)`))
    const changes = section(page, 'franchise-cart-changes')
    await expect(changes).toBeVisible()
    await expect(changes.getByRole('listitem').filter({ hasText: UNAVAILABLE_PRODUCT })).toContainText('Not sold at this location')
    await expect(changes).toContainText('FIXTURE-OFFER')
    await expect(changes).toContainText('Fixture wallet')
    await expect(changes).toContainText(/driver tip/i)
    await expect(changes).toContainText(/17\.75/)
    await changes.getByRole('button', { name: 'Continue', exact: true }).click()
    const cartOpen = control(page, 'cart-open')
    await cartOpen.click()
    const cart = page.getByRole('dialog', { name: 'Your cart' })
    await expect(cart.getByRole('heading', { name: 'Fixture Franchise Branch' })).toBeVisible()
    await expect(cart).toContainText(MENU_PRODUCT)
    await expect(cart).not.toContainText(UNAVAILABLE_PRODUCT)
    await expect(cart.getByRole('row', { name: /subtotal.*17\.75/i })).toBeVisible()
    await expect(control(cart, 'cart-checkout')).toBeEnabled()
    await control(cart, 'cart-checkout').click()
    await expect(page).toHaveURL(new RegExp(`/checkout/${DESTINATION}(?:[?#]|$)`))
  })
}

test('direct checkout requires a location and retries a temporary checkout lock', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'defaults', fromCheckout: true, productCount: 2, transferError: 'cart.checkout_in_progress' })
  await expect(selector(page)).toBeVisible()
  await expect(section(page, 'checkout')).toHaveCount(0)
  await storeAction(selector(page), BRANCH_ID).click()
  const alert = selector(page).getByRole('alert')
  await expect(alert).toContainText(/checkout is in progress/i)
  await expect(page).toHaveURL(new RegExp(`/checkout/${SOURCE}(?:[?#]|$)`))
  await expect(section(page, 'checkout')).toHaveCount(0)
  await alert.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/checkout/${DESTINATION}(?:[?#]|$)`))
  expect(transferWrites(app).map(({ body }) => body)).toEqual([{ business_id: BRANCH_ID }, { business_id: BRANCH_ID }])
  const changes = section(page, 'franchise-cart-changes')
  await expect(changes).toContainText(UNAVAILABLE_PRODUCT)
  await expect(changes).toContainText(/17\.75/)
})

test('opening an existing unassigned cart from the header requires a location', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'defaults', existingCart: true })
  await expect(menu(page)).toBeVisible()
  await control(page, 'cart-open').click()
  await expect(selector(page)).toBeVisible()
  const cart = page.getByRole('dialog', { name: 'Your cart' })
  await expect(cart).toHaveCount(0)
  await storeAction(selector(page), MAIN_ID).click()
  await expect(page).toHaveURL(new RegExp(`/store/${MAIN_SLUG}(?:[?#]|$)`))
  await expect(cart).toContainText(MENU_PRODUCT)
  expect(transferWrites(app)).toHaveLength(0)
})

test('the cart column and mobile bar hide the total until the customer chooses a store', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'cafe', existingCart: true, template: 'menu_index' })
  await expect(menu(page)).toBeVisible()
  const desktop = page.viewportSize().width >= 1000
  const cart = section(page, desktop ? 'business-cart-aside' : 'business-cart-bar')
  await expect(cart).toBeVisible()
  if (desktop) {
    await expect(cart).toContainText('Choose your store to see the total')
    await expect(cart.getByRole('row', { name: /subtotal|total/i })).toHaveCount(0)
  }
  await expect(cart).not.toContainText(/12\.50/)
  await expect(control(cart, 'cart-checkout')).toHaveCount(0)
  await expect(selector(page)).toHaveCount(0)
  await cart.getByRole('button', { name: desktop ? 'Choose your store to see the total' : 'View cart', exact: true }).click()
  await expect(selector(page)).toBeVisible()
  expect(transferWrites(app)).toHaveLength(0)
})

test('the brand menu labels paid extras with an estimated price', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'defaults', showExtras: true })
  await page.getByRole('button', { name: 'Synthetic Custom Bowl', exact: true }).click()
  const product = section(page, 'product-customization')
  await expect(product).toBeVisible()
  const paidExtra = control(product, 'product-suboption').filter({ hasText: 'Fixture citrus sauce' })
  await expect(paidExtra).toContainText(/from.*1\.00/i)
})

test('the checkout subpath remains gated after an order read fails and recovers on retry', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'defaults', fromCheckout: true, entryPath: `/Checkout/${SOURCE}/x`, orderReadFailure: true })
  const pickStore = selector(page)
  const retry = control(pickStore, 'franchise-order-retry')
  await expect(retry).toBeVisible()
  await expect(section(page, 'checkout')).toHaveCount(0)
  expect(transferWrites(app)).toHaveLength(0)
  await retry.click()
  await expect(storeAction(pickStore, MAIN_ID)).toBeVisible()
  await expect(section(page, 'checkout')).toHaveCount(0)
  await storeAction(pickStore, BRANCH_ID).click()
  await expect(page).toHaveURL(new RegExp(`/checkout/${DESTINATION}(?:[?#]|$)`))
  expect(transferWrites(app)).toHaveLength(1)
})

test('an occupied destination opens the existing cart when the customer chooses its action', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'defaults', existingCart: true, transferError: 'cart.destination_occupied' })
  await expect(menu(page)).toBeVisible()
  await control(page, 'cart-open').click()
  await storeAction(selector(page), BRANCH_ID).click()
  const alert = selector(page).getByRole('alert')
  await expect(alert).toContainText(/already have a cart/i)
  await alert.getByRole('button', { name: 'Go to my cart at Fixture Franchise Branch' }).click()
  await expect(page).toHaveURL(new RegExp(`/store/${BRANCH_SLUG}(?:[?#]|$)`))
  const cart = page.getByRole('dialog', { name: 'Your cart' })
  await expect(cart).toContainText('Fixture Franchise Branch')
  await expect(cart.getByRole('row', { name: /subtotal.*17\.75/i })).toBeVisible()
  await expect(section(page, 'franchise-cart-changes')).toHaveCount(0)
  expect(transferWrites(app)).toHaveLength(1)
})

test('a closed main location sends the first add only after the customer chooses an open branch', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'defaults', mainClosed: true, quickAdd: true })
  await expect(menu(page)).toBeVisible()
  await control(page, 'business-product-add').first().click()
  await expect(selector(page)).toBeVisible()
  expect(writes(app, '/carts/add_product')).toHaveLength(0)
  await storeAction(selector(page), BRANCH_ID).click()
  await expect(page).toHaveURL(new RegExp(`/store/${BRANCH_SLUG}(?:[?#]|$)`))
  await expect.poll(() => writes(app, '/carts/add_product')).toHaveLength(1)
  const { body } = writes(app, '/carts/add_product')[0]
  expect(body.business_id).toBe(BRANCH_ID)
  expect(JSON.parse(body.product)).toMatchObject({ id: 8321, quantity: 1 })
  expect(transferWrites(app)).toHaveLength(0)
})

test('a lost direct add response offers the destination store without submitting another add', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'defaults', mainClosed: true, quickAdd: true, ambiguousAdd: true })
  await expect(menu(page)).toBeVisible()
  await control(page, 'business-product-add').first().click()
  await storeAction(selector(page), BRANCH_ID).click()
  const unconfirmed = section(page, 'franchise-add-unconfirmed')
  await expect(unconfirmed).toContainText(MENU_PRODUCT)
  const review = control(unconfirmed, 'franchise-add-review-store')
  await expect(review).toBeVisible()
  await expect(page).not.toHaveURL(new RegExp(`/store/${BRANCH_SLUG}(?:[?#]|$)`))
  await review.click()
  await expect(page).toHaveURL(new RegExp(`/store/${BRANCH_SLUG}(?:[?#]|$)`))
  const adds = writes(app, '/carts/add_product')
  expect(adds).toHaveLength(1)
  expect(adds[0].body.business_id).toBe(BRANCH_ID)
  expect(transferWrites(app)).toHaveLength(0)
})

test('a completed transfer with a lost response reconciles the cart without an item breakdown', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'defaults', existingCart: true, productCount: 2, reconciledTransfer: true, matchingProductIds: true })
  await expect(menu(page)).toBeVisible()
  await control(page, 'cart-open').click()
  await storeAction(selector(page), BRANCH_ID).click()
  await expect(page).toHaveURL(new RegExp(`/store/${BRANCH_SLUG}(?:[?#]|$)`))
  const changes = section(page, 'franchise-cart-changes')
  await expect(changes).toContainText('Your cart moved to Fixture Franchise Branch.')
  await expect(changes).not.toContainText(/Removed from your cart|Previous estimated total|FIXTURE-OFFER|Fixture wallet|Fixture Jardín Bowl/i)
  expect(transferWrites(app)).toHaveLength(1)
})

test('an unrelated cart found after a lost transfer response requires the customer to choose to review it', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'defaults', existingCart: true, productCount: 2, reconciledTransfer: true })
  await expect(menu(page)).toBeVisible()
  const originalUrl = page.url()
  await control(page, 'cart-open').click()
  await storeAction(selector(page), BRANCH_ID).click()
  const review = selector(page).getByRole('button', { name: 'Review your cart at Fixture Franchise Branch', exact: true })
  await expect(review).toBeVisible()
  await expect(page).toHaveURL(originalUrl)
  await expect(section(page, 'franchise-cart-changes')).toHaveCount(0)
  await review.click()
  await expect(page).toHaveURL(new RegExp(`/store/${BRANCH_SLUG}(?:[?#]|$)`))
  await expect(page.getByRole('dialog', { name: 'Your cart' })).toContainText('Fixture Franchise Branch')
  expect(transferWrites(app)).toHaveLength(1)
})

test('multi-cart waits for a store and uses only the transferred cart for checkout', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'defaults', existingCart: true, entryPath: '/multi-cart' })
  await expect(storeAction(selector(page), BRANCH_ID)).toBeVisible()
  await expect(page).toHaveURL(/\/multi-cart(?:[?#]|$)/)
  await expect(section(page, 'multi-cart-preparation')).toHaveCount(0)
  await storeAction(selector(page), BRANCH_ID).click()
  await expect(page).toHaveURL(new RegExp(`/checkout/${DESTINATION}(?:[?#]|$)`))
  expect(transferWrites(app)).toHaveLength(1)
})

test('guest checkout retries saving the local delivery address before allowing a transfer', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'defaults', fromCheckout: true, guestAddressRetry: true })
  const addressWrites = () => writes(app, '/users/9201/addresses')
  const retry = control(selector(page), 'franchise-order-retry')
  await expect(retry).toBeVisible()
  expect(addressWrites()).toHaveLength(1)
  await expect(section(page, 'checkout')).toHaveCount(0)
  expect(transferWrites(app)).toHaveLength(0)
  await retry.click()
  await expect(storeAction(selector(page), BRANCH_ID)).toBeVisible()
  expect(addressWrites()).toHaveLength(2)
  expect(addressWrites()[1].body).toMatchObject({ address: '100 Synthetic Market Street' })
  await expect(section(page, 'checkout')).toHaveCount(0)
  await storeAction(selector(page), BRANCH_ID).click()
  await expect(page).toHaveURL(new RegExp(`/checkout/${DESTINATION}(?:[?#]|$)`))
  expect(transferWrites(app)).toHaveLength(1)
})

test('a checkout in another tab reconciles a completed transfer without posting it again', async ({ page, app, context }) => {
  const remoteTransfer = { committed: false }
  await open(app, { mode: 'menu_first', theme: 'defaults', fromCheckout: true, remoteTransfer })
  await expect(storeAction(selector(page), BRANCH_ID)).toBeVisible()
  await expect(section(page, 'checkout')).toHaveCount(0)
  const orderReads = () => app.requestLog.matched.filter(({ method, pattern }) => method === 'GET' && pattern === readPattern('/order_options')).length
  const initialReads = orderReads()
  const otherTab = await context.newPage()
  try {
    const url = `${APP_ORIGIN}/__franchise-test-storage`
    await otherTab.route(url, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Franchise selection in another tab</title>' }))
    await otherTab.goto(url)
    // Stand in for the first tab's committed API write. Its real storage helper
    // publishes the UUIDs to the checkout running in the other tab.
    remoteTransfer.committed = true
    await otherTab.evaluate(async ({ modulePath, franchise, store, transfer }) => {
      const { saveChosenStore } = await import(modulePath)
      saveChosenStore(franchise, store, 2, transfer)
    }, {
      modulePath: '/src/utils/franchiseStore.js',
      franchise: FRANCHISE,
      store: { id: BRANCH_ID, slug: BRANCH_SLUG, name: 'Fixture Franchise Branch' },
      transfer: { fromUuid: SOURCE, toUuid: DESTINATION }
    })
    await expect.poll(orderReads).toBeGreaterThan(initialReads)
    await expect(page).toHaveURL(new RegExp(`/checkout/${DESTINATION}(?:[?#]|$)`))
    const changes = section(page, 'franchise-cart-changes')
    await expect(changes).toContainText('Your cart moved to Fixture Franchise Branch.')
    await expect(changes).not.toContainText(/Removed from your cart|Previous estimated total/i)
    expect(transferWrites(app)).toHaveLength(0)
  } finally {
    await otherTab.close()
  }
})

test('a guest can retry a failed transfer without adding the product again', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'cafe', guest: true, networkFailure: true })
  await expect(menu(page)).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('user')).guest_id)).toBe(4242)
  await addProduct(app, MENU_PRODUCT, 1, 8321)
  await storeAction(selector(page), BRANCH_ID).click()
  const alert = selector(page).getByRole('alert')
  await expect(alert).toContainText(/check your connection/i)
  await alert.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/store/${BRANCH_SLUG}(?:[?#]|$)`))
  expect(transferWrites(app).map(({ body }) => body)).toEqual([{ business_id: BRANCH_ID }, { business_id: BRANCH_ID }])
  expect(writes(app, '/carts/add_product')).toHaveLength(1)
})

test('menu_first rejects an out-of-zone branch and lets the customer keep choosing', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'cafe', transferError: 'cart.out_of_zone' })
  await expect(menu(page)).toBeVisible()
  await addProduct(app, MENU_PRODUCT, 1, 8321)
  await expect(selector(page)).toBeVisible()
  await storeAction(selector(page), BRANCH_ID).click()
  await expect.poll(() => transferWrites(app)).toHaveLength(1)
  await expect(selector(page).getByRole('alert')).toContainText(/deliver|coverage|address|zone/i)
  await expect(selector(page)).toBeVisible()
  await expect(storeAction(selector(page), MAIN_ID)).toBeEnabled()
  await expect(page).not.toHaveURL(/\/checkout\//)
  await expect(section(page, 'franchise-cart-changes')).toHaveCount(0)
  await storeAction(selector(page), MAIN_ID).click()
  await expect(page).toHaveURL(new RegExp(`/store/${MAIN_SLUG}(?:[?#]|$)`))
  expect(transferWrites(app)).toHaveLength(1)
})

test('a pickup-only branch acknowledges the pickup order type before transferring the cart', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'defaults', pickupOnly: true })
  await expect(menu(page)).toBeVisible()
  await addProduct(app, MENU_PRODUCT, 1, 8321)
  const pickup = storeAction(selector(page), BRANCH_ID)
  await expect(pickup).toHaveAccessibleName(/^Order pickup, /)

  const sequence = []
  page.on('response', (response) => {
    const request = response.request()
    if (request.method() === 'PUT' && new URL(response.url()).pathname.endsWith('/order_options') && request.postDataJSON()?.type === 2 && response.ok()) sequence.push('pickup saved')
  })
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith(TRANSFER_PATH)) sequence.push('transfer requested')
  })
  await pickup.click()
  await expect(page).toHaveURL(new RegExp(`/store/${BRANCH_SLUG}(?:[?#]|$)`))
  expect(sequence).toEqual(['pickup saved', 'transfer requested'])
  expect(transferWrites(app).map(({ body }) => body)).toEqual([{ business_id: BRANCH_ID }])
})

test('menu_first confirms the main store without transferring the source cart', async ({ page, app }) => {
  await open(app, { mode: 'menu_first', theme: 'defaults', quickAdd: true })
  await expect(menu(page)).toBeVisible()
  await addProduct(app, MENU_PRODUCT, 1, 8321, { quickAdd: true })
  await expect(section(page, 'product-customization-dialog')).toHaveCount(0)
  await expect(selector(page)).toBeVisible()
  await storeAction(selector(page), MAIN_ID).click()
  await expect(selector(page)).toBeHidden()
  await expect(page).toHaveURL(new RegExp(`/store/${MAIN_SLUG}(?:[?#]|$)`))
  expect(transferWrites(app)).toHaveLength(0)
  await expect(section(page, 'franchise-cart-changes')).toHaveCount(0)
})

test('store_first keeps the existing location picker before entering the menu', async ({ page, app }) => {
  await open(app, { mode: 'store_first', theme: 'grill' })
  const locations = section(page, 'store-selector')
  await expect(locations).toHaveAttribute('data-layout', 'cards')
  await expect(menu(page)).toHaveCount(0)
  await storeAction(locations, MAIN_ID).click()
  await expect(page).toHaveURL(new RegExp(`/store/${MAIN_SLUG}(?:[?#]|$)`))
  await expect(menu(page)).toBeVisible()
  await expect(page.getByText(/from.*12\.50/i)).toHaveCount(0)
  await addProduct(app, MENU_PRODUCT, 1, 8321)
  await expect(selector(page)).toHaveCount(0)
  expect(transferWrites(app)).toHaveLength(0)
})
