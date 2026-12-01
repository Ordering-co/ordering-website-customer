import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// The order page's three designs (components.order_details.base.template: `receipt`, the default, `classic` and
// `live`) in a real Chromium, at a phone's and a desktop's width, for a pickup and a delivery in each state. The page
// (order-details.fixture.jsx) is the app's real OrderDetails and ordering-components' real controller with an
// order that is handed to it. No server. What is asserted is the DOM (text, computed style, boxes, requests): who
// ordered (the name whole and in bold, the phone and the email in part, never the full number), where it goes or
// is picked up, how it was paid, the notes, the step that is on, no overflow and a clean console. Nothing leaves
// the page: every request is recorded and none writes; an order is never created.
// With `ORDER_DETAILS_CAPTURES=<dir>` the spec also saves the screenshots a person reads (not an assertion).

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/order-details.fixture.jsx')
})

const THEME = 'defaults'
const DESIGNS = ['receipt', 'classic', 'live']
const WIDTHS = [390, 1440]
const MODES = ['pickup', 'delivery']
const WRITES = ['POST', 'PUT', 'PATCH', 'DELETE']
const CAPTURES = process.env.ORDER_DETAILS_CAPTURES

// The fixture's order: who ordered and what is private of it
const CUSTOMER = { name: 'Ana Pérez', phone: '•••• 4567', email: 'a•••@example.test', address: '18 Example Street, Austin TX', notes: 'Floor 3, ring twice' }
const PRIVATE = ['2025554567', '202-555-4567', '(202) 555-4567', '5554567', 'ana.perez', 'ana.perez@example.test']
const STORE = { name: 'Demo Kitchen', address: '100 Example Street, Austin, TX 78701' }
const PAYMENT = 'VISA •••• 4242'
const COMMENT = 'No shichimi on the donburi, please'

// each state: the status, what the title says and which step is on (null: all of them are done, or there are none)
const STATES = {
  pickup: [
    { key: 'received', status: 0, title: 'Order received', step: 'Received' },
    { key: 'preparing', status: 7, title: 'Your order is being prepared', step: 'Preparing' },
    { key: 'ready', status: 4, title: 'Ready for pickup!', step: 'Ready for pickup' },
    { key: 'done', status: 15, title: 'Picked up. Enjoy!', step: null, done: true },
    { key: 'canceled', status: 16, title: 'Order canceled', step: null, terminal: true }
  ],
  delivery: [
    { key: 'received', status: 0, title: 'Order received', step: 'Received' },
    { key: 'preparing', status: 7, title: 'Your order is being prepared', step: 'Preparing' },
    { key: 'on-the-way', status: 9, title: 'Your order is on the way', step: 'On the way' },
    { key: 'done', status: 11, title: 'Delivered. Enjoy!', step: null, done: true },
    { key: 'canceled', status: 16, title: 'Order canceled', step: null, terminal: true }
  ]
}

const MAP_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="320" viewBox="0 0 640 320"><rect width="640" height="320" fill="#e9eef0"/><path d="M0 200 C160 150 260 260 420 190 S600 120 640 150" stroke="#fff" stroke-width="18" fill="none"/><path d="M120 0 L220 320" stroke="#fff" stroke-width="12" fill="none"/><rect x="40" y="40" width="120" height="70" fill="#d4e3d2"/><circle cx="430" cy="190" r="9" fill="#2f6fed"/></svg>'
const BLANK_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'

// A page with the order page mounted. Every request that is not a `data:` one goes through the context's route
// (`net`): the Mapbox image is answered with an SVG and anything else is answered empty and noted.
const open = async (browser, { width = 390, height = 900, design, mode = 'pickup', status = 7, theme = THEME, ...options }) => {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })
  const net = []
  await ctx.route(/^https?:/, (route) => {
    const request = route.request()
    net.push({ method: request.method(), url: request.url() })
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: /api\.mapbox\.com/.test(request.url()) ? MAP_SVG : BLANK_SVG })
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error}`))
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && errors.push(`console ${message.type()}: ${message.text()}`))
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate(([id, settings]) => window.mountOrder(id, settings), [theme, { template: design, mode, status, ...options }])
  await page.locator('[data-doc-section=order-details]').waitFor()
  // the map image is asked for once the page is on; the page is quiet when it has loaded
  await page.waitForLoadState('load')
  return { page, ctx, errors, net, width }
}
const close = async ({ ctx, errors }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  await ctx.close()
}

// Nothing leaves the page and no order is made: every request the page made is in `window.__requests` (the app's
// fetch) or is a read the route answered (the Mapbox image); none of them writes.
const assertNoWrites = async ({ page, net }, what) => {
  const recorded = await page.evaluate(() => window.__requests)
  expect(recorded.filter((request) => WRITES.includes(request.method)), `${what}: the page wrote nothing through fetch`).toEqual([])
  expect(recorded.filter((request) => /\/orders\b/.test(request.url) && request.method !== 'GET'), `${what}: no order was created`).toEqual([])
  expect(net.filter((request) => request.method !== 'GET'), `${what}: no request that writes left the page`).toEqual([])
  expect(net.filter((request) => !/^https:\/\/api\.mapbox\.com\//.test(request.url)), `${what}: the only thing the page asked the network for is the map's image`).toEqual([])
}

const noOverflow = async (page, what) => {
  const { scroll, client, body } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth, body: document.body.scrollWidth }))
  expect(scroll, `${what}: the page is not wider than the window (${scroll} > ${client})`).toBeLessThanOrEqual(client)
  expect(body, `${what}: the body is not wider than the window (${body} > ${client})`).toBeLessThanOrEqual(client)
}

// Every element of the page is inside the window's width (nothing is cut at the right or the left edge)
const nothingCut = async (page, what) => {
  const cut = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    return [...document.querySelectorAll('[data-doc-section=order-details] *')]
      .filter((element) => {
        const box = element.getBoundingClientRect()
        return box.width > 0 && box.height > 0 && (box.right > width + 1 || box.left < -1)
      })
      .slice(0, 5)
      .map((element) => `${element.tagName.toLowerCase()}.${String(element.className).slice(0, 40)} ${Math.round(element.getBoundingClientRect().left)}..${Math.round(element.getBoundingClientRect().right)}`)
  })
  expect(cut, `${what}: no element goes past the window's edges`).toEqual([])
}

// The page's text as a person reads it, and its markup (where a number could hide)
const readable = (page) => page.evaluate(() => document.querySelector('[data-doc-section=order-details]').innerText)
const markup = (page) => page.evaluate(() => document.querySelector('[data-doc-section=order-details]').innerHTML)

// The step that is on: the element with aria-current=step, named by its text or its aria-label (the live design's
// bars have only the name for assistive technology)
const activeStep = (page) => page.evaluate(() => {
  const now = [...document.querySelectorAll('[aria-current=step]')]
  return now.map((element) => (element.getAttribute('aria-label') || element.innerText || '').trim().split('\n')[0])
})
// the four steps' names in order and the state of each (the classic and the receipt say it with their text)
const stepNames = (page) => page.evaluate(() => {
  const list = document.querySelector('[aria-label="Order steps"]')
  if (!list) return []
  return [...list.children].map((element) => (element.getAttribute('aria-label') || element.innerText || '').trim().split('\n')[0])
})

const nameBold = async (page, name) => {
  // who the order is for: a visible strong that says the whole name, in a weight that stands out from the text
  const strong = page.locator('strong').filter({ hasText: `Order for ${name}` }).first()
  await expect(strong, 'the name of who ordered is shown, whole').toBeVisible()
  const { weight, bodyWeight } = await strong.evaluate((element) => ({
    weight: parseInt(getComputedStyle(element).fontWeight, 10),
    bodyWeight: parseInt(getComputedStyle(element.parentElement).fontWeight, 10)
  }))
  expect(weight, 'the name is in a heavier weight than the text around it').toBeGreaterThan(bodyWeight)
  expect(weight, 'the name is in a weight of 500 or more').toBeGreaterThanOrEqual(500)
  const box = await strong.boundingBox()
  expect(box, 'the name is not cut').not.toBeNull()
  return strong
}

// A detail of the order's card: its name above and its value (the DOM is <dt> and <dd> in a row)
const detail = (page, label) => page.locator('[data-doc-section=order-customer] dt', { hasText: new RegExp(`^${label}$`) })
const valueOf = (page, label) => detail(page, label).locator('xpath=following-sibling::dd[1]')

// What the three designs say of who ordered, for a mode
const assertCustomer = async (page, { mode, what }) => {
  await nameBold(page, CUSTOMER.name)
  const card = page.locator('[data-doc-section=order-customer]')
  await expect(card, `${what}: the details of the order`).toBeVisible()
  await expect(valueOf(page, 'Phone'), `${what}: the phone is in part`).toHaveText(CUSTOMER.phone)
  await expect(valueOf(page, 'Email'), `${what}: the email is in part`).toHaveText(CUSTOMER.email)
  await expect(valueOf(page, 'Payment method'), `${what}: how it was paid`).toHaveText(PAYMENT)
  await expect(valueOf(page, 'Order notes'), `${what}: the notes of the order`).toHaveText(COMMENT)
  if (mode === 'delivery') {
    await expect(valueOf(page, 'Delivery Address'), `${what}: where it goes`).toContainText(CUSTOMER.address)
    await expect(valueOf(page, 'Delivery Address'), `${what}: the address' notes come with it`).toContainText(CUSTOMER.notes)
    await expect(detail(page, 'Pickup under the name'), `${what}: a delivery has no pickup name`).toHaveCount(0)
  } else {
    await expect(valueOf(page, 'Pickup under the name'), `${what}: a pickup is under a name`).toHaveText(CUSTOMER.name)
    await expect(detail(page, 'Delivery Address'), `${what}: a pickup has no delivery address`).toHaveCount(0)
  }
  // the number and the email are never whole, in the text or in the markup
  const [text, html] = await Promise.all([readable(page), markup(page)])
  for (const secret of PRIVATE) {
    expect(text.includes(secret), `${what}: "${secret}" is not in the text`).toBe(false)
    expect(html.includes(secret), `${what}: "${secret}" is not in the markup`).toBe(false)
  }
  // the details are laid out inside the window and their values are not cut (a long address wraps)
  const clipped = await card.evaluate((element) => [...element.querySelectorAll('dd')].filter((dd) => dd.scrollWidth > dd.clientWidth + 1).map((dd) => dd.innerText))
  expect(clipped, `${what}: no value of the details is cut`).toEqual([])
}

// Where an order is picked up: the store and its address, in the page. A delivery has them nowhere
const assertPlace = async (page, { mode, what }) => {
  const text = await readable(page)
  if (mode === 'pickup') {
    expect(text, `${what}: the pickup point`).toContain(STORE.address)
    expect(text, `${what}: the store`).toContain(STORE.name)
    expect(text, `${what}: the customer's address is not on a pickup`).not.toContain(CUSTOMER.address)
  } else {
    expect(text, `${what}: the delivery address`).toContain(CUSTOMER.address)
    expect(text, `${what}: the store's address is not on a delivery`).not.toContain(STORE.address)
  }
}

const assertStep = async (page, { state, mode, what, design }) => {
  await expect(page.locator('body'), `${what}: the title of the state`).toContainText(state.title)
  if (state.terminal) {
    expect(await activeStep(page), `${what}: a canceled order has no step on`).toEqual([])
    return
  }
  if (state.done) {
    expect(await activeStep(page), `${what}: a finished order has no step still going`).toEqual([])
    return
  }
  expect(await activeStep(page), `${what}: the step that is on`).toEqual([state.step])
  // what comes next is said whole: a sentence is never cut to a line (the classic's header clamps its meta lines)
  const next = page.locator('p', { hasText: /^Next:/ }).first()
  await expect(next, `${what}: what comes next`).toBeVisible()
  expect(await next.evaluate((element) => element.scrollHeight - element.clientHeight), `${what}: "what comes next" is not cut`).toBeLessThanOrEqual(1)
  const names = await stepNames(page)
  expect(names, `${what}: the four steps`).toEqual(mode === 'delivery' ? ['Received', 'Preparing', 'On the way', 'Delivered'] : ['Received', 'Preparing', 'Ready for pickup', 'Picked up'])
  // the steps before the one that is on are done, the ones after it still to come (the receipt draws a check in the done ones)
  if (design === 'receipt') {
    const checks = await page.locator('[aria-label="Order steps"] svg').count()
    expect(checks, `${what}: a check in each step done`).toBe(names.indexOf(state.step))
  }
}

const capture = async (page, name) => {
  if (!CAPTURES) return
  fs.mkdirSync(CAPTURES, { recursive: true })
  await page.screenshot({ path: path.join(CAPTURES, `${name}.png`), fullPage: true })
}

test.describe('the order page\'s designs, in each state, at each width', () => {
  for (const design of DESIGNS) {
    for (const width of WIDTHS) {
      for (const mode of MODES) {
        for (const state of STATES[mode]) {
          test(`${design} · ${mode} · ${state.key} at ${width}px`, async ({ browser }) => {
            const what = `${design} ${mode} ${state.key} ${width}px`
            // a delivery that goes has a driver and the store's map
            const going = mode === 'delivery' && state.status === 9
            const scene = await open(browser, { width, design, mode, status: state.status, driver: going, map: going || (mode === 'pickup' && state.key === 'ready') })
            const { page } = scene

            // the design that was asked for is the one that is drawn
            await expect(page.locator(`[data-doc-section=order-details-${design === 'classic' ? (state.done || state.terminal ? 'terminal' : 'active') : design}]`), `${what}: the design`).toBeVisible()
            await expect(page.locator('[data-doc-section=order-details-receipt]')).toHaveCount(design === 'receipt' ? 1 : 0)
            await expect(page.locator('[data-doc-section=order-details-live]')).toHaveCount(design === 'live' ? 1 : 0)

            await assertStep(page, { state, mode, what, design })
            await assertCustomer(page, { mode, what })
            // a canceled order does not say where to pick it up (the receipt keeps it for what is still to come)
            if (!state.terminal) await assertPlace(page, { mode, what })
            await expect(page.locator('h1, h2').filter({ hasText: state.title }).or(page.getByText(state.title, { exact: true })).first(), `${what}: the state is said in a title`).toBeVisible()
            await noOverflow(page, what)
            await nothingCut(page, what)

            // the order's lines and its total are there (the receipt, or the live design's folded row that opens)
            if (design === 'live') {
              await expect(page.locator('[data-doc-control=order-fold]'), `${what}: the order folded in a row`).toBeVisible()
              await page.locator('[data-doc-control=order-fold]').click()
              await expect(page.locator('[data-doc-section=order-details-summary]')).toContainText('Pork Yakiniku Donburi')
              await noOverflow(page, `${what} (the order open)`)
            } else {
              // (the classic's finished order is the legacy page: its lines are in the page, not in the active summary)
              await expect(page.locator('[data-doc-section=order-details]')).toContainText('Pork Yakiniku Donburi')
              await expect(page.locator('[data-doc-section=order-details]')).toContainText('Total')
            }

            await assertNoWrites(scene, what)
            await close(scene)
          })
        }
      }
    }
  }
})

test.describe('what the designs keep of the order page', () => {
  for (const design of DESIGNS) {
    test(`${design}: the map and the driver of a delivery that is on its way`, async ({ browser }) => {
      for (const width of WIDTHS) {
        const scene = await open(browser, { width, design, mode: 'delivery', status: 9, driver: true, map: true })
        const { page } = scene
        const what = `${design} ${width}px`
        // the driver: his name, the vehicle and his actions
        const page_ = page.locator('[data-doc-section=order-details]')
        await expect(page_, `${what}: the driver`).toContainText('Tom Rider')
        await expect(page_).toContainText('Your driver')
        if (design !== 'classic') {
          await expect(page.locator('[data-doc-section=order-driver]')).toBeVisible()
          await expect(page.locator('[data-doc-section=order-driver]')).toContainText('MA21 KLT')
        }
        await expect(page.locator('[data-doc-control=order-message-driver]'), `${what}: message the driver`).toBeVisible()
        await expect(page.getByRole('button', { name: 'Call driver' }), `${what}: call the driver`).toBeVisible()
        // the map: its static image was asked for (Mapbox) and is on the page, loaded
        await expect.poll(() => scene.net.filter((request) => /api\.mapbox\.com/.test(request.url)).length, { message: `${what}: the map's image was asked for` }).toBeGreaterThan(0)
        const map = page.locator('img[src*="api.mapbox.com"]').first()
        await expect(map, `${what}: the map`).toBeVisible()
        await expect.poll(() => map.evaluate((image) => image.complete && image.naturalWidth > 0), { message: `${what}: the map's image loaded` }).toBe(true)
        await noOverflow(page, what)
        await assertNoWrites(scene, what)
        await close(scene)
      }
    })

    test(`${design}: no map and no driver when the store has none`, async ({ browser }) => {
      const scene = await open(browser, { width: 390, design, mode: 'delivery', status: 9 })
      const { page } = scene
      await expect(page.locator('img[src*="api.mapbox.com"]')).toHaveCount(0)
      await expect(page.locator('[data-doc-section=order-driver]')).toHaveCount(0)
      await expect(page.locator('[data-doc-section=order-details]')).not.toContainText('Tom Rider')
      await expect(page.locator('[data-doc-section=order-details]')).toContainText('Your order is on the way')
      await noOverflow(page, `${design} without a map`)
      await assertNoWrites(scene, `${design} without a map`)
      await close(scene)
    })

    test(`${design}: a finished order is rated, ordered again, and the store is written to`, async ({ browser }) => {
      for (const [mode, status] of [['delivery', 11], ['pickup', 15]]) {
        for (const width of WIDTHS) {
          const scene = await open(browser, { width, design, mode, status })
          const { page } = scene
          const what = `${design} ${mode} done ${width}px`
          await expect(page.locator('[data-doc-control=order-review-open]'), `${what}: Review`).toBeVisible()
          await expect(page.getByRole('button', { name: 'Review your order' }), `${what}: the stars that open the review`).toBeVisible()
          await expect(page.locator('[data-doc-control=order-again]'), `${what}: Order again`).toBeVisible()
          // the receipt and the live design keep the store's actions after a finished order; the classic's finished order (its legacy page) does not have them
          if (design !== 'classic') await expect(page.locator('[data-doc-control=order-message-business]'), `${what}: message the store`).toBeVisible()
          await assertNoWrites(scene, what)
          await close(scene)
        }
      }
    })

    test(`${design}: a canceled order can be ordered again but not rated`, async ({ browser }) => {
      const scene = await open(browser, { width: 390, design, mode: 'delivery', status: 16 })
      const { page } = scene
      await expect(page.locator('[data-doc-control=order-review-open]')).toHaveCount(0)
      await expect(page.locator('[data-doc-control=order-again]')).toBeVisible()
      await assertNoWrites(scene, `${design} canceled`)
      await close(scene)
    })

    test(`${design}: the store's message button is there while the order goes on, and so is its owner's help`, async ({ browser }) => {
      for (const width of WIDTHS) {
        for (const [mode, status] of [['pickup', 7], ['delivery', 7]]) {
          const scene = await open(browser, { width, design, mode, status })
          const { page } = scene
          const what = `${design} ${mode} ${width}px`
          const message = page.locator('[data-doc-control=order-message-business]')
          await expect(message, `${what}: message the store`).toBeVisible()
          await expect(message).toBeEnabled()
          await expect(message).toContainText('Message')
          await expect(page.getByRole('button', { name: 'Help' }), `${what}: help`).toBeVisible()
          await expect(page.getByRole('button', { name: 'Go to store' }), `${what}: go to store`).toBeVisible()
          await assertNoWrites(scene, what)
          await close(scene)
        }
      }
    })

    // the row of actions (go to store, message, call, help) shares the width in equal columns; a name that
    // did not fit came out of its button and over its neighbour at 1380 px
    for (const theme of ['defaults', 'grill', 'cafe']) {
      test(`${design} · ${theme}: the store's actions stay inside their buttons and apart, at 390, 1024, 1280 and 1440 px and with text 40 % bigger`, async ({ browser }) => {
        for (const width of [390, 1024, 1280, 1440]) {
          for (const zoom of [100, 140]) {
            const scene = await open(browser, { width, design, mode: 'pickup', status: 7, theme })
            const { page } = scene
            const what = `${design} · ${theme} · ${width}px · text ${zoom} %`
            if (zoom !== 100) await page.addStyleTag({ content: `html { font-size: ${zoom}% }` })
            const boxes = await page.evaluate(() => {
              const names = /^(Go to store|Message the store|Call|Help)$/
              return [...document.querySelectorAll('[data-doc-section=order-details] button')]
                .map((button) => ({ button, name: button.innerText.replace(/\s+/g, ' ').trim() }))
                .filter(({ name }) => names.test(name))
                .map(({ button, name }) => {
                  const box = button.getBoundingClientRect()
                  // the icon and the text are children of the button: each one must be inside its box
                  const outside = [...button.querySelectorAll('svg, span')].map((part) => part.getBoundingClientRect())
                    .filter((part) => part.width > 0 && (part.left < box.left - 1 || part.right > box.right + 1)).length
                  return { name, left: box.left, right: box.right, top: box.top, bottom: box.bottom, spill: button.scrollWidth - button.clientWidth, outside }
                })
            })
            expect(boxes.map((box) => box.name), `${what}: the actions are drawn`).toEqual(expect.arrayContaining(['Message the store', 'Help']))
            for (const box of boxes) {
              expect(box.spill, `${what}: "${box.name}" does not spill out of its button`).toBeLessThanOrEqual(1)
              expect(box.outside, `${what}: the icon and the text of "${box.name}" are inside its button`).toBe(0)
            }
            for (const [index, a] of boxes.entries()) {
              for (const b of boxes.slice(index + 1)) {
                const apart = a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1
                expect(apart, `${what}: "${a.name}" and "${b.name}" do not overlap`).toBe(true)
              }
            }
            await close(scene)
          }
        }
      })
    }

    test(`${design}: a guest is invited to create an account, in both flows, and a customer with an account is not`, async ({ browser }) => {
      for (const flow of ['signup_form', 'in_window']) {
        for (const width of WIDTHS) {
          const scene = await open(browser, { width, design, mode: 'pickup', status: 4, guest: true, flow })
          const { page } = scene
          const what = `${design} guest ${flow} ${width}px`
          const invite = page.locator('[data-doc-section=order-account-invite]')
          await expect(invite, `${what}: the invitation`).toBeVisible()
          await expect(invite.getByRole('heading')).toContainText('Save this order to an account')
          if (flow === 'signup_form') {
            // the button opens the sign-up (the page's modal); nothing is asked here
            await expect(invite.locator('input')).toHaveCount(0)
            await expect(invite.getByRole('button', { name: 'Create account' })).toBeVisible()
          } else {
            // the guest gave everything the sign-up asks: a password is all that is asked, and it is checked here
            await expect(invite.locator('input[type=password]'), `${what}: a password`).toBeVisible()
            await invite.getByRole('button', { name: 'Create account' }).click()
            await expect(invite.getByRole('alert'), `${what}: an empty password is said, not sent`).toContainText('required')
          }
          await noOverflow(page, what)
          // opening the invitation or asking for an account without a password writes nothing
          await assertNoWrites(scene, what)
          await close(scene)
        }
      }
      const scene = await open(browser, { width: 390, design, mode: 'pickup', status: 4, guest: false })
      await expect(scene.page.locator('[data-doc-section=order-account-invite]')).toHaveCount(0)
      await close(scene)
    })

    test(`${design}: what the theme hides stays hidden, the name never`, async ({ browser }) => {
      const scene = await open(browser, { width: 390, design, mode: 'delivery', status: 7, hide: ['confirmation.customer.phone', 'confirmation.customer.email', 'confirmation.customer.address'] })
      const { page } = scene
      await nameBold(page, CUSTOMER.name)
      await expect(detail(page, 'Phone')).toHaveCount(0)
      await expect(detail(page, 'Email')).toHaveCount(0)
      await expect(detail(page, 'Delivery Address')).toHaveCount(0)
      const text = await readable(page)
      expect(text).not.toContain(CUSTOMER.phone)
      expect(text).not.toContain(CUSTOMER.email)
      expect(text).not.toContain(CUSTOMER.address)
      await expect(valueOf(page, 'Payment method')).toHaveText(PAYMENT)
      await close(scene)
    })

    test(`${design}: Spanish and right to left`, async ({ browser }) => {
      const scene = await open(browser, { width: 390, design, mode: 'pickup', status: 4, language: 'es', rtl: true })
      const { page } = scene
      await expect(page.locator('strong').filter({ hasText: 'Pedido de Ana Pérez' }).first()).toBeVisible()
      await expect(page.locator('[data-doc-section=order-details]')).toContainText('¡Listo para recoger!')
      expect(await activeStep(page)).toEqual(['Listo para recoger'])
      // the phone's mask stays whole in a right to left line (a run of digits is not reversed into another number)
      await expect(valueOf(page, 'Phone')).toContainText('4567')
      await noOverflow(page, `${design} rtl`)
      await nothingCut(page, `${design} rtl`)
      await assertNoWrites(scene, `${design} rtl`)
      await close(scene)
    })
  }

  test('a theme without the design is the receipt, whatever it holds', async ({ browser }) => {
    // the schema's default, as the app builds a theme from nothing
    const probe = await open(browser, { design: 'receipt' })
    expect(await probe.page.evaluate(() => window.defaultTemplate())).toBe('receipt')
    await close(probe)
    // an empty value and one the code does not know
    for (const template of [null, 'no-such-design']) {
      const scene = await open(browser, { design: template, mode: 'pickup', status: 7 })
      expect(await scene.page.evaluate(() => window.expected().template)).toBe(template)
      await expect(scene.page.locator('[data-doc-section=order-details-receipt]'), `template ${String(template)} draws the receipt`).toBeVisible()
      await expect(scene.page.locator('[data-doc-section=order-details-live]')).toHaveCount(0)
      await close(scene)
    }
  })
})

test.describe('captures', () => {
  test.skip(!CAPTURES, 'set ORDER_DETAILS_CAPTURES=<dir> to save the screenshots')
  for (const design of DESIGNS) {
    for (const width of WIDTHS) {
      test(`${design} at ${width}px`, async ({ browser }) => {
        const live = design === 'live'
        const scene = await open(browser, { width, height: 900, design, mode: live ? 'delivery' : 'pickup', status: live ? 9 : 4, driver: live, map: true })
        await expect.poll(() => scene.page.evaluate(() => [...document.images].every((image) => image.complete))).toBe(true)
        await capture(scene.page, `${design}-${width}`)
        await close(scene)
      })
    }
  }
})
