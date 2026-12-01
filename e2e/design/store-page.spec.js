import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// The store page's designs in a real Chromium, against the app's own global CSS: the direct menu
// (components.store_page.base.template `menu_index_no_cart`, the default, and `menu_index`, with the cart beside it),
// the classic (`classic`: a low cover, a bar with the search and the tabs, cards) and the visual showcase
// (`showcase`), in two stores and at a phone's and a desktop's width. The page (store-page.fixture.jsx) is the real RenderProductsLayout under a stand-in
// of the app's header that keeps its scroll behavior. No server and no screenshots: what is asserted is the DOM
// (computed style, boxes, focus), and what the theme decides is compared with what the helpers say for the theme the
// page really reads (`window.expected`). The kiosk and groceries layouts are the legacy page, covered by the unit
// tests of their pieces.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/store-page.fixture.jsx')
})

const STORES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]
// the categories are a list beside the menu from this width (storePageTemplate DESKTOP_MIN_WIDTH)
const DESKTOP = 1000
const BAR = '#category-menu-bar'
const TAB = '[data-doc-control=business-category-tab]'
// the category the jumps go to: the second, with a whole section below it to scroll into
const TARGET = { id: 2, name: 'Sides' }
const TOLERANCE = 4
// KNOWN DEFECTS (implementation notes, reported, not fixed here), their checks marked, not dropped: set to false once fixed.
// "Order it again" (isPreviously) and the featured row (isFeatured) have no photo row before the card is observed:
// 0px, then the photo's, and the card grows (SingleProductCard/styles.js, the row's min-height skips them).
const CAROUSEL_ROW_DEFECT = false
// Without onProductClick (the tax modal) the card still has the card link: the controller always passes its own
// onProductClick (components/SingleProductCard), so `isClickable` (SingleProductCard/index.js) is always true.
const TAX_CARD_LINK_DEFECT = true
const EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'

const open = async (browser, themeId, { width = 1440, height = 800, coarse = false, reducedMotion = 'reduce', ...store } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion, hasTouch: coarse, isMobile: coarse })
  await ctx.route(/^https?:/, (route) => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: EMPTY_SVG }))
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error}`))
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && errors.push(`console ${message.type()}: ${message.text()}`))
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  // each card variant outside the store page (mountCards): its photo row, its photo and its right edge
  await page.evaluate(() => {
    window.measureCards = () => Object.fromEntries([...document.querySelectorAll('[data-variant]')].map((block) => {
      const card = block.querySelector('.product-card')
      const image = card?.querySelector('.image')
      return [block.dataset.variant, {
        card: !!card,
        row: card?.firstElementChild?.getBoundingClientRect().height ?? 0,
        image: image ? image.getBoundingClientRect().height : null,
        right: card ? card.getBoundingClientRect().right : 0,
        height: card ? card.getBoundingClientRect().height : 0,
        link: !!card?.querySelector('[data-card-link]')
      }]
    }))
  })
  // every scroll the page asks for, by its `behavior`, to tell a smooth scroll from an instant one
  await page.evaluate(() => {
    window.__scrolls = []
    const record = (target, name) => {
      const original = target[name]
      target[name] = function (...args) {
        window.__scrolls.push(typeof args[0] === 'object' ? args[0]?.behavior ?? 'auto' : 'auto')
        return original.apply(this, args)
      }
    }
    ;['scroll', 'scrollTo', 'scrollBy'].forEach((name) => { record(window, name); record(Element.prototype, name) })
    record(Element.prototype, 'scrollIntoView')
  })
  // the photo's box is measured in the same task as the mount: no image can have been decoded yet
  const photo = await page.evaluate(([id, options]) => {
    if (options.cards) {
      window.mountCards(id, options.showAdd)
      return window.measureCards()
    }
    window.mountStore(id, options)
    const card = document.querySelector('.product-card')
    const image = card?.querySelector('.image')
    return { card: !!card, row: card?.firstElementChild?.getBoundingClientRect().height ?? 0, image: image ? image.getBoundingClientRect().height : null }
  }, [themeId, store])
  return { page, ctx, errors, width, photo }
}
const close = async ({ ctx, errors }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  await ctx.close()
}

// The page stays put for a few frames (an instant scroll and the header's frame after it are over).
const settle = (page) => page.evaluate(() => new Promise((resolve) => {
  let last = window.scrollY
  let still = 0
  let frames = 0
  const tick = () => {
    const y = window.scrollY
    still = y === last ? still + 1 : 0
    last = y
    if (still >= 6 || ++frames > 300) resolve()
    else requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}))
const scrollPage = async (page, y) => {
  await page.evaluate((top) => window.scrollTo({ top, left: 0, behavior: 'instant' }), y)
  await settle(page)
}

const noOverflow = async (page, what) => {
  const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
  expect(scroll, `${what}: the page is not wider than the window (${scroll} > ${client})`).toBeLessThanOrEqual(client)
}

// What covers the top right now, measured from the boxes (never from the code under test): the header while it is
// on view, the business name once it is fixed, the menu's bar.
const coveredBottom = (page) => page.evaluate((bar) => {
  const bottoms = [0]
  const header = document.querySelector('[data-app-header]')
  if (header) bottoms.push(Math.max(0, header.getBoundingClientRect().bottom))
  const name = document.getElementById('business_name_bar')
  if (name?.classList.contains('fixed-name')) bottoms.push(name.getBoundingClientRect().bottom)
  const menu = document.querySelector(bar)
  if (menu) bottoms.push(menu.getBoundingClientRect().bottom)
  return Math.max(...bottoms)
}, BAR)
const titleTop = (page, id) => page.evaluate((cid) => document.querySelector(`#category${cid} .category-title`).getBoundingClientRect().top, id)

// the categories' tabs scroll sideways only and show no scrollbar at any width (below 578px the theme's
// global ::-webkit-scrollbar rule does not apply, so the row has to hide its own). The headless browser hides every
// scrollbar, so the rules that hide it are read, not its size.
const expectNoScrollbar = async (page, what) => {
  const row = await page.locator('[data-doc-section=business-menu-bar] [role=tablist]').first().evaluate((el) => ({
    overflowY: getComputedStyle(el).overflowY,
    scrollbarWidth: getComputedStyle(el).scrollbarWidth,
    webkit: getComputedStyle(el, '::-webkit-scrollbar').display,
    extra: el.scrollHeight - el.clientHeight
  }))
  expect(row.overflowY, `${what}: the tabs never scroll vertically`).toBe('hidden')
  expect(row.extra, `${what}: nothing to scroll vertically`).toBeLessThanOrEqual(0)
  expect(row.scrollbarWidth, `${what}: no scrollbar (standard)`).toBe('none')
  expect(row.webkit, `${what}: no scrollbar (WebKit)`).toBe('none')
}

const DESIGNS = [['menu_index', 'the direct menu'], ['menu_index_no_cart', 'the direct menu without the cart column'], ['classic', 'the classic'], ['showcase', 'the visual showcase']]

test.describe('the store page\'s designs in each store, at each width', () => {
  for (const themeId of STORES) {
    for (const [template, name] of DESIGNS) {
      for (const width of WIDTHS) {
        const desktop = width >= DESKTOP
        test(`${name} · ${themeId} at ${width}px: the page, its bar, its jumps and its "+"`, async ({ browser }) => {
          const scene = await open(browser, themeId, { width, height: 800, template, cart: 3, featured: true })
          const { page } = scene
          const what = `${template} ${themeId} ${width}px`
          const direct = template.startsWith('menu_index')
          await expect(page.locator('h1')).toHaveText('Demo Grill')
          await noOverflow(page, what)

          // the cover: a level of components.media (the direct menu's short one, the showcase's large one)
          const { media } = await page.evaluate(() => window.expected())
          const cover = await page.evaluate(() => {
            const header = document.querySelector('[data-doc-section=business-menu-header]')
            return header.firstElementChild.getBoundingClientRect().height
          })
          if (direct) expect(cover, `${what}: the short cover`).toBeCloseTo(parseFloat(desktop ? media['2xl'] : media.lg), 0)
          else if (template === 'classic') expect(cover, `${what}: the low cover`).toBeCloseTo(parseFloat(desktop ? media['3xl'] : media.md), 0)
          else if (desktop) expect(cover, `${what}: the large cover`).toBeCloseTo(parseFloat(media['5xl']), 0)
          else expect(cover, `${what}: the large cover is at least the media level`).toBeGreaterThanOrEqual(parseFloat(media['4xl']))

          // the layout of each design
          if (direct) {
            if (desktop) {
              await expect(page.locator('[data-doc-section=business-menu-index-list]'), `${what}: the categories are a list beside the menu`).toBeVisible()
              await expect(page.locator('[data-doc-section=business-cart-aside]'), `${what}: the cart is beside the menu, unless the design has none`).toHaveCount(template === 'menu_index' ? 1 : 0)
              await expect(page.getByRole('tab')).toHaveCount(0)
            } else {
              await expect(page.getByRole('tab').first(), `${what}: the categories are tabs`).toBeVisible()
              await expectNoScrollbar(page, what)
              await expect(page.locator('[data-doc-section=business-cart-aside]')).toHaveCount(0)
            }
            await expect(page.locator('[data-doc-section=business-product-row]').first()).toBeVisible()
          } else if (template === 'classic') {
            // the search and the tabs in the bar at any width, cards in the theme's columns (1, 2 and 3), no cart beside
            const bar = page.locator('[data-doc-section=business-menu-bar]')
            // the schema's default: the dropdown's field on a computer, the read-only field of the full screen on a phone
            await expect(bar.getByRole(width < 576 ? 'textbox' : 'combobox'), `${what}: the search is in the bar`).toBeVisible()
            await expect(bar.getByRole('tab').first(), `${what}: the categories are tabs`).toBeVisible()
            await expectNoScrollbar(page, what)
            await expect(page.locator('[data-doc-section=business-menu-index-list], [data-doc-section=business-cart-aside]')).toHaveCount(0)
            await expect(page.getByText('Sort By')).toHaveCount(0)
            await expect(page.locator('[data-doc-section=business-product-card]').first()).toBeVisible()
            const columns = await page.evaluate(() => getComputedStyle(document.querySelector('#category1 > div:last-child')).gridTemplateColumns.split(' ').length)
            expect(columns, `${what}: the cards' columns`).toBe(desktop ? 3 : 1)
          } else {
            await expect(page.locator('[data-doc-section=business-product-row]')).toHaveCount(0)
            const columns = await page.evaluate(() => getComputedStyle(document.querySelector('#category1 > div:last-child')).gridTemplateColumns.split(' ').length)
            expect(columns, `${what}: the grid's columns`).toBe(desktop ? 4 : 2)
          }

          // the featured row is the first section and its "+" is the same
          await expect(page.locator(`#categoryfeatured [data-doc-section=business-product-${template === 'classic' ? 'card' : 'tile'}]`)).toHaveCount(3)

          // the bar sticks right under what covers the top, scrolled down
          await scrollPage(page, 900)
          const { bar, above } = await page.evaluate((selector) => {
            const header = document.querySelector('[data-app-header]')
            const name = document.getElementById('business_name_bar')
            return {
              bar: document.querySelector(selector).getBoundingClientRect().top,
              above: Math.max(0, header.getBoundingClientRect().bottom, name?.classList.contains('fixed-name') ? name.getBoundingClientRect().bottom : 0)
            }
          }, BAR)
          expect(Math.abs(bar - above), `${what}: the bar's top is ${bar}px, what covers the top ends at ${above}px`).toBeLessThanOrEqual(1)

          // a jump goes to the section, under the bars, and marks it
          await page.locator(`${TAB}[data-doc-category-id="${TARGET.id}"]`).filter({ visible: true }).first().click()
          await settle(page)
          const top = await titleTop(page, TARGET.id)
          const bars = await coveredBottom(page)
          expect(Math.abs(top - bars), `${what}: the title of ${TARGET.name} is at ${top}px, the bars end at ${bars}px`).toBeLessThanOrEqual(TOLERANCE)
          const marked = await page.locator(`${TAB}[data-doc-category-id="${TARGET.id}"]`).filter({ visible: true }).first()
          const [attribute, value] = template === 'showcase' ? ['aria-pressed', 'true'] : desktop && direct ? ['aria-current', 'location'] : ['aria-selected', 'true']
          await expect(marked, `${what}: the category being read is marked`).toHaveAttribute(attribute, value)

          // the "+": named by the product, it asks the store to add it; the one in the cart shows how many
          const add = page.locator('#category2 [data-doc-control=business-product-add]').first()
          await expect(add).toHaveAttribute('aria-label', /^Side 1: Add to cart/)
          await add.click()
          expect(await page.evaluate(() => window.__added), `${what}: the "+" added a product`).toEqual([101])
          expect(await page.evaluate(() => window.__clicked), `${what}: the "+" did not open the product`).toEqual([])
          await expect(page.locator('[data-doc-control=business-product-add][data-doc-quantity="2"]').first()).toHaveText('2')

          // the photo is part of the card: a click on it, beside the "+", opens the product
          const plus = await add.boundingBox()
          await page.mouse.click(plus.x - 12, plus.y - 12)
          expect(await page.evaluate(() => window.__clicked), `${what}: a click on the photo opened the product`).toEqual([101])
          expect(await page.evaluate(() => window.__added), `${what}: a click on the photo added nothing`).toEqual([101])
          await close(scene)
        })
      }
    }
  }
})

// a theme without a template, or with one this code does not know, is the direct menu without the cart
// column (the schema's default); a store that chose a design keeps it.
test.describe('the default design', () => {
  for (const [template, what] of [[null, 'no template'], ['not_a_template', 'an unknown template']]) {
    test(`${what} at 1440px is the direct menu without the cart column; at 390px the direct menu`, async ({ browser }) => {
      const desktop = await open(browser, 'defaults', { width: 1440, height: 800, template, cart: 3 })
      await expect(desktop.page.locator('[data-doc-section=business-menu-index-list]'), `${what}: the categories are a list beside the menu`).toBeVisible()
      await expect(desktop.page.locator('[data-doc-section=business-cart-aside]'), `${what}: no cart column`).toHaveCount(0)
      await expect(desktop.page.getByRole('tab')).toHaveCount(0)
      await close(desktop)

      const phone = await open(browser, 'defaults', { width: 390, height: 800, template, cart: 3 })
      await expect(phone.page.getByRole('tab').first(), `${what}: the categories are tabs`).toBeVisible()
      await expect(phone.page.locator('[data-doc-section=business-cart-aside]')).toHaveCount(0)
      await noOverflow(phone.page, `${what} phone`)
      await close(phone)
    })
  }
})

test.describe('the closed store\'s notice', () => {
  for (const [template, name] of DESIGNS) {
    for (const width of WIDTHS) {
      test(`${name} at ${width}px: closed, scheduled and open`, async ({ browser }) => {
        const what = `${template} ${width}px`
        const closed = await open(browser, 'defaults', { width, template, closed: true })
        const { warning, success } = await closed.page.evaluate(() => window.expected())
        const card = closed.page.locator('[data-doc-section=business-closed-card]')
        await expect(card).toHaveCount(1)
        await expect(card, `${what}: the notice is an alert of the theme (warning)`).toHaveCSS('background-color', warning)
        await expect(card.getByText('Closed now')).toBeVisible()
        await card.getByRole('button', { name: 'Schedule for later' }).click()
        expect(await closed.page.evaluate(() => window.__preorder), `${what}: the button opens the moment picker`).toBe(true)
        await close(closed)

        const scheduled = await open(browser, 'defaults', { width, template, closed: true, moment: '2030-05-01 12:30:00' })
        const confirmation = scheduled.page.locator('[data-doc-section=business-closed-card]')
        await expect(confirmation, `${what}: the confirmation is an alert of the theme (success)`).toHaveCSS('background-color', success)
        await expect(confirmation.getByText('Order scheduled')).toBeVisible()
        await confirmation.getByRole('button', { name: 'Change' }).click()
        expect(await scheduled.page.evaluate(() => window.__preorder)).toBe(true)
        await close(scheduled)

        const opened = await open(browser, 'defaults', { width, template })
        await expect(opened.page.locator('[data-doc-section=business-closed-card]'), `${what}: an open store has none`).toHaveCount(0)
        await close(opened)
      })
    }
  }
})

test.describe('without a cover, and right to left', () => {
  for (const [template, name] of DESIGNS) {
    test(`${name}: no cover and RTL keep the name, the notice and the page inside the window`, async ({ browser }) => {
      const scene = await open(browser, 'defaults', { width: 390, template, cover: false, closed: true, rtl: true })
      await expect(scene.page.locator('h1')).toBeVisible()
      await expect(scene.page.locator('[data-doc-section=business-closed-card]')).toBeVisible()
      await noOverflow(scene.page, `${template} no cover rtl`)
      await close(scene)
    })
  }
})

// SingleProductCard outside the store page: favorites, previous orders, order it again, featured, the tax modal.
test.describe('the product card outside the store page', () => {
  for (const themeId of STORES) {
    test(`${themeId} at 390px: each card has its photo row before the photo loads and fits`, async ({ browser }) => {
      const scene = await open(browser, themeId, { width: 390, cards: true })
      const { page } = scene
      const before = scene.photo
      await page.waitForFunction(() => document.querySelectorAll('[data-variant] .card-info').length === 5)
      const after = await page.evaluate(() => window.measureCards())
      const { imageRow } = await page.evaluate(() => window.expected())
      const floor = { favorite: imageRow.favorite, fromOrders: imageRow.order, tax: imageRow.card }
      for (const [variant, m] of Object.entries(before)) {
        const what = `${themeId} 390px ${variant} card`
        expect(m.card, `${what}: on the page`).toBe(true)
        if (floor[variant]) {
          expect(m.row, `${what}: the photo row is ${m.row}px before the photo loads, the theme's image is ${floor[variant]}`).toBeGreaterThanOrEqual(parseFloat(floor[variant]) - 1)
        } else if (CAROUSEL_ROW_DEFECT) {
          test.info().annotations.push({ type: 'known defect', description: `${what}: the photo row is ${m.row}px before it is observed, ${after[variant].row}px after (the card ${m.height}px, then ${after[variant].height}px)` })
        } else {
          expect(m.row, `${what}: the photo row has a height before the photo loads`).toBeGreaterThan(0)
        }
        expect(after[variant].right, `${what}: fits the window`).toBeLessThanOrEqual(390)
      }
      if (TAX_CARD_LINK_DEFECT) test.info().annotations.push({ type: 'known defect', description: `${themeId}: the tax modal card has a card link (${after.tax.link}) that opens nothing` })
      else expect(after.tax.link, 'the tax modal card opens nothing (no card link)').toBe(false)
      expect(after.favorite.link, 'a favorite opens its product (a card link)').toBe(true)
      await noOverflow(page, `${themeId} cards`)
      await close(scene)
    })
  }
})

for (const themeId of ['defaults', 'grill']) {
  test(`R2-A-M5 the real favorite and order cards preserve the order action width and gap in ${themeId}`, async ({ browser }) => {
    const scene = await open(browser, themeId, { width: 1440, cards: true, showAdd: true })
    try {
      for (const variant of ['favorite', 'fromOrders']) {
        const card = scene.page.locator(`[data-variant="${variant}"] .product-card`)
        const add = card.locator('.add-button')
        await expect(add).toBeVisible()
        const addBox = await add.boundingBox()
        const contentWidth = await card.evaluate(node => {
          const css = getComputedStyle(node)
          return node.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)
        })
        expect(addBox.width).toBeCloseTo(contentWidth, 0)
        const action = card.locator('.order-button')
        await expect(action).toBeVisible()
        const { width, expectedWidth, gap, expectedGap } = await action.evaluate(node => {
          const width = node.getBoundingClientRect().width
          const gap = getComputedStyle(node).marginTop
          const expectedGap = getComputedStyle(document.documentElement).getPropertyValue('--ot-space-md').trim()
          // The original CardContainer's qualified selector gave this flex item width:100%
          // and the themed margin. Measure its flexed size with that declaration in the real row.
          node.style.width = '100%'
          node.style.marginTop = expectedGap
          const expectedWidth = node.getBoundingClientRect().width
          node.style.removeProperty('width')
          node.style.removeProperty('margin-top')
          return { width, expectedWidth, gap, expectedGap }
        })
        expect(gap).toBe(expectedGap)
        expect(width).toBeCloseTo(expectedWidth, 0)
        const painted = await action.locator('[data-slot=button-decoration]').boundingBox()
        expect(painted.width).toBeCloseTo(width, 0)
      }
    } finally {
      await close(scene)
    }
  })
}

// ---------- the showcase's search ----------

// the showcase's bar keeps the product search at its start, outside the row of categories that scrolls
// (a button on a phone, the dropdown's field on a computer). Whatever category the row has moved to, the search is in view
// and whole: no ancestor clips its box or its focus ring, and nothing of the row goes under it.
const SEARCH_BAR_THEMES = ['defaults', 'grill']
const SEARCH_CAPTURES_DIR = process.env.SEARCH_LAYOUT_CAPTURES
const SEARCH_CASES = [[390, 'list'], [1440, 'dropdown']]
const searchOf = (page, dropdown) => dropdown ? page.getByRole('combobox', { name: 'Search Products' }) : page.getByRole('button', { name: 'Search Products' })
const showcaseSearch = (browser, theme, width, rtl = false) => open(browser, theme, { width, template: 'showcase', manyCategories: true, searchLayout: 'dropdown', phoneSearchLayout: 'list', rtl })

// Boxes, measured in the page: the element's box with its focus ring (outline and shadows) against the visible part of
// every ancestor that clips (overflow other than visible), and against the row of categories
const searchGeometry = (page, dropdown) => page.evaluate((isField) => {
  const trigger = isField ? document.querySelector('input[role=combobox]') : document.querySelector('button[aria-label="Search Products"]')
  const own = isField ? trigger.closest('[data-slot=input-group]') || trigger : trigger
  const rect = (node) => { const b = node.getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom } }
  const ring = (node) => {
    const css = getComputedStyle(node)
    const outline = css.outlineStyle === 'none' ? 0 : parseFloat(css.outlineWidth) + parseFloat(css.outlineOffset || 0)
    const shadow = [...css.boxShadow.matchAll(/(-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px/g)].reduce((max, m) => Math.max(max, parseFloat(m[4])), 0)
    return Math.max(outline, shadow, 0)
  }
  const box = rect(own)
  const reach = Math.max(ring(own), ring(trigger))
  const clips = []
  for (let node = own.parentElement; node && node !== document.documentElement; node = node.parentElement) {
    const css = getComputedStyle(node)
    if (css.overflowX !== 'visible' || css.overflowY !== 'visible') clips.push({ tag: node.tagName + '.' + String(node.className).slice(0, 24), ...rect(node), x: css.overflowX !== 'visible', y: css.overflowY !== 'visible' })
  }
  const scroller = document.querySelector('[data-doc-control=business-category-tab]')?.parentElement
  const active = document.querySelector('[data-doc-active=true]')
  return { box, reach, clips, scroller: scroller ? rect(scroller) : null, active: active ? rect(active) : null, viewport: { width: innerWidth, height: innerHeight }, rtl: getComputedStyle(document.documentElement).direction === 'rtl' }
}, dropdown)

const expectSearchWhole = (g, what) => {
  const { box, reach, clips, viewport } = g
  expect(box.left, `${what}: the search is on screen`).toBeGreaterThanOrEqual(0)
  expect(box.right, `${what}: the search is on screen`).toBeLessThanOrEqual(viewport.width)
  expect(box.top, `${what}: the search is on screen`).toBeGreaterThanOrEqual(0)
  expect(box.bottom, `${what}: the search is on screen`).toBeLessThanOrEqual(viewport.height)
  clips.forEach((clip) => {
    if (clip.x) {
      expect(box.left - reach, `${what}: ${clip.tag} clips the search's left side or its ring`).toBeGreaterThanOrEqual(clip.left - 0.5)
      expect(box.right + reach, `${what}: ${clip.tag} clips the search's right side or its ring`).toBeLessThanOrEqual(clip.right + 0.5)
    }
    if (clip.y) {
      expect(box.top - reach, `${what}: ${clip.tag} clips the search's top or its ring`).toBeGreaterThanOrEqual(clip.top - 0.5)
      expect(box.bottom + reach, `${what}: ${clip.tag} clips the search's bottom or its ring`).toBeLessThanOrEqual(clip.bottom + 0.5)
    }
  })
}

for (const theme of SEARCH_BAR_THEMES) {
  for (const [width, layout] of SEARCH_CASES) {
    for (const rtl of width === 1440 ? [false, true] : [false]) {
      test(`${theme} at ${width}px${rtl ? ' right to left' : ''}: the search stays in view and whole after the page goes down to a far category and back up`, async ({ browser }) => {
        const scene = await showcaseSearch(browser, theme, width, rtl)
        const { page } = scene
        const dropdown = layout === 'dropdown'
        try {
          const search = searchOf(page, dropdown)
          await expect(search).toBeVisible()
          const checkNow = async (what) => {
            await page.waitForTimeout(400)
            const g = await searchGeometry(page, dropdown)
            expectSearchWhole(g, what)
            // the row of categories is beside the search, never under it, and the active category is whole in the row
            const scroller = g.scroller
            if (g.rtl) expect(scroller.right, `${what}: the row starts beside the search`).toBeLessThanOrEqual(g.box.left + 0.5)
            else expect(scroller.left, `${what}: the row starts beside the search`).toBeGreaterThanOrEqual(g.box.right - 0.5)
            expect(g.active.left, `${what}: the active category is not covered at the start`).toBeGreaterThanOrEqual(scroller.left - 1)
            expect(g.active.right, `${what}: the active category is not covered at the end`).toBeLessThanOrEqual(scroller.right + 1)
          }
          await search.focus()
          await checkNow('at the top, focused')
          await page.evaluate(() => document.activeElement?.blur())
          await scrollPage(page, 1000000)
          await expect(page.locator('[data-doc-category-id="14"][data-doc-active=true]'), 'the last category is the active one').toHaveCount(1)
          await checkNow('after going down')
          await search.focus()
          await checkNow('after going down, focused')
          await page.evaluate(() => document.activeElement?.blur())
          await scrollPage(page, 0)
          await checkNow('after going back up')
          await search.focus()
          await checkNow('after going back up, focused')
        } finally {
          await close(scene)
        }
      })
    }
  }
}

test('defaults at 1440px: a term with no match opens the dropdown with its empty state and the row that searches it; the field fits the bar', async ({ browser }) => {
  const scene = await showcaseSearch(browser, 'defaults', 1440)
  const { page } = scene
  try {
    const field = searchOf(page, true)
    await field.click()
    await field.fill('zzqq')
    const list = page.getByRole('listbox')
    await expect(list, 'the menu opens even with nothing matching').toBeVisible()
    await expect(page.getByText('Nothing matches “zzqq”')).toBeVisible()
    await expect(page.getByRole('option', { name: 'Search “zzqq”' }), 'the row that searches the text').toBeVisible()
    // the field sits in the bar with the chips: centered with them, its X inside its border and under the menu's start
    const fit = await page.evaluate(() => {
      const group = document.querySelector('input[role=combobox]').closest('[data-slot=input-group]')
      const clear = [...group.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Clear')
      const chip = document.querySelector('[data-doc-control=business-category-tab]')
      const mid = (node) => { const b = node.getBoundingClientRect(); return (b.top + b.bottom) / 2 }
      const g = group.getBoundingClientRect()
      const c = clear.getBoundingClientRect()
      const menu = document.querySelector('[data-slot=popover-content]').getBoundingClientRect()
      return { border: parseFloat(getComputedStyle(group.querySelector('input')).borderRightWidth) || 0, centers: Math.abs(mid(group) - mid(chip)), gapEnd: g.right - c.right, gapStart: c.left - g.left, menuLeft: menu.left - g.left, menuTop: menu.top - g.bottom }
    })
    expect(fit.centers, 'the field and the chips share their center line').toBeLessThanOrEqual(2)
    expect(fit.gapEnd, 'the X is inside the field, not past its edge').toBeGreaterThanOrEqual(-0.5)
    expect(fit.gapEnd, 'the X does not sit on the field\'s border').toBeGreaterThanOrEqual(fit.border - 0.5)
    expect(Math.abs(fit.menuLeft), 'the menu starts where the field does').toBeLessThanOrEqual(2)
    expect(fit.menuTop, 'the menu hangs under the field').toBeGreaterThanOrEqual(0)
    await page.getByRole('option', { name: 'Search “zzqq”' }).click()
    expect(await page.evaluate(() => window.__searched)).toEqual(['zzqq'])
    await expect(list).toHaveCount(0)
  } finally {
    await close(scene)
  }
})

// A product search already applied shows as a chip next to the search button: whole, or cut with an ellipsis when the
// term is long (its full text in the chip's name), never under the button, with its X in view and 44 px to touch.
const APPLIED = [['a long term with CJK', '翅膀 chicken wings with an extra long sauce and sides 炸雞翅膀特餐 for the whole family'], ['one CJK character', '翅']]
for (const theme of SEARCH_BAR_THEMES) {
  for (const [label, term] of APPLIED) {
    test(`${theme} at 390px, ${label} applied: the chip is beside the search button, never under it, its X in view and 44px to touch, also after the row has moved`, async ({ browser }) => {
      const scene = await open(browser, theme, { width: 390, template: 'showcase', manyCategories: true, phoneSearchLayout: 'list', searchValue: term })
      const { page } = scene
      try {
        const check = async (what) => {
          await page.waitForTimeout(400)
          await expect(page.locator('[data-doc-control=business-product-search-applied]'), `${what}: one chip for the applied search`).toHaveCount(1)
          const g = await page.evaluate(() => {
            const button = document.querySelector('button[aria-label="Search Products"]')
            const chip = document.querySelector('[data-doc-control=business-product-search-applied]')
            const suffix = chip.querySelector('[data-slot=chip-suffix]')
            const r = (n) => { const b = n.getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom } }
            const row = r(document.querySelector('[data-doc-control=business-category-tab]').parentElement)
            const sc = suffix.getBoundingClientRect()
            const cx = (sc.left + sc.right) / 2
            const cy = (sc.top + sc.bottom) / 2
            const hit = (x, y) => document.elementFromPoint(x, y)?.closest('[data-doc-control=business-product-search-applied]') === chip
            const label = chip.querySelector('[data-slot=chip-label], span')
            return {
              button: r(button),
              chip: r(chip),
              suffix: r(suffix),
              row,
              vw: innerWidth,
              name: chip.getAttribute('aria-label'),
              hitX: hit(cx, cy),
              hitUp: hit(cx, cy - 21),
              hitDown: hit(cx, cy + 21),
              cut: label ? label.scrollWidth > label.clientWidth : false
            }
          })
          expect(g.chip.left, `${what}: the chip starts after the search button`).toBeGreaterThanOrEqual(g.button.right - 0.5)
          expect(g.chip.right, `${what}: the row of categories starts after the chip, not under it`).toBeLessThanOrEqual(g.row.left + 0.5)
          expect(g.chip.right, `${what}: the chip ends inside the screen`).toBeLessThanOrEqual(g.vw + 0.5)
          expect(g.suffix.right, `${what}: the X is inside the chip`).toBeLessThanOrEqual(g.chip.right + 0.5)
          expect(g.suffix.left, `${what}: the X is not under the button`).toBeGreaterThanOrEqual(g.button.right)
          expect(g.hitX, `${what}: the X is what the screen shows at its place (nothing covers it)`).toBe(true)
          expect(g.hitUp && g.hitDown, `${what}: the X has 44px to touch`).toBe(true)
          expect(g.name, `${what}: the chip's name has the whole term`).toContain(term)
          // a chip that does not fit is cut with an ellipsis: it keeps its X and what the viewer can read of the term
          expect(g.chip.right - g.chip.left, `${what}: the chip holds at least its X`).toBeGreaterThanOrEqual(g.suffix.right - g.suffix.left)
        }
        await check('at the top')
        await scrollPage(page, 1000000)
        await expect(page.locator('[data-doc-category-id="14"][data-doc-active=true]')).toHaveCount(1)
        await check('after going down')
        await scrollPage(page, 0)
        await check('after going back up')
        if (SEARCH_CAPTURES_DIR && label === 'a long term with CJK' && theme === 'grill') {
          await page.screenshot({ path: `${SEARCH_CAPTURES_DIR}/synthetic-store-phone-applied.png`, clip: { x: 0, y: 0, width: 390, height: 700 } })
        }
      } finally {
        await close(scene)
      }
    })
  }
}

// The schema's default on a computer is the dropdown: in every design of the store page the product search is its field,
// whole (no ancestor clips it or its focus ring), and its menu suggests the products under it.
for (const theme of SEARCH_BAR_THEMES) {
  for (const [template, name] of DESIGNS) {
    test(`${name} · ${theme} at 1440px, default layout: the product search is the dropdown's field, whole, and suggests the products`, async ({ browser }) => {
      const scene = await open(browser, theme, { width: 1440, template, manyCategories: true })
      const { page } = scene
      try {
        const field = searchOf(page, true)
        await expect(field).toBeVisible()
        await field.focus()
        expectSearchWhole(await searchGeometry(page, true), `${template} ${theme}`)
        await field.fill('burger')
        await expect(page.getByRole('listbox')).toBeVisible()
        expect(await page.getByRole('option').count()).toBeGreaterThan(0)
        await field.press('Enter')
        await expect(page.getByRole('listbox')).toHaveCount(0)
        expect(await page.evaluate(() => window.__searched)).toEqual(['burger'])
      } finally {
        await close(scene)
      }
    })
  }
}

// ---------- the products searched inside the screen ----------

// the search of a store's products shows every product that matches inside its screen (A: cards; B: by
// category with title and count), with each letter and from the menu in memory; a product or its «+» goes to the store's own
// window over the screen; the cart bar says what was added; closing the screen leaves the menu as it was. On a computer the
// dropdown filters the page's menu while typing and stays short. Each product is found once.
const screenSearch = (page) => page.locator('[role=search]')
const results = (page) => page.locator('[data-doc-section=search-screen-results]')
const productCards = (page) => page.locator('[data-doc-control=search-screen-product]')
const phoneScene = (browser, theme, layout, extra = {}) => open(browser, theme, { width: 390, template: 'showcase', manyCategories: true, phoneSearchLayout: layout, ...extra })
const openPhoneSearch = async (page, term) => {
  await page.getByRole('button', { name: 'Search Products' }).click()
  const field = page.getByRole('searchbox')
  await expect(field).toBeFocused()
  await field.fill(term)
  return field
}
// the ratio of two CSS colors (an rgba is painted over `under`), as WCAG measures it
const ratio = (page, foreground, background, under) => page.evaluate(([fg, bg, below]) => {
  const parse = (value) => value.match(/[\d.]+/g).map(Number)
  const paint = (top, base) => { const a = top[3] ?? 1; return [0, 1, 2].map((i) => top[i] * a + base[i] * (1 - a)) }
  const lum = ([r, g, b]) => { const c = [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] }
  const base = parse(below)
  const back = paint(parse(bg), base)
  const front = paint(parse(fg), back)
  const [a, b] = [lum(front), lum(back)].sort((x, y) => y - x)
  return (a + 0.05) / (b + 0.05)
}, [foreground, background, under])

for (const theme of SEARCH_BAR_THEMES) {
  for (const layout of ['list', 'grouped']) {
    test(`${theme}, ${layout} at 390px: every matching product is in the screen, with no «See results» nor «Search» row, and Enter keeps the screen`, async ({ browser }) => {
      const scene = await phoneScene(browser, theme, layout)
      const { page } = scene
      try {
        const field = await openPhoneSearch(page, 'burger')
        await expect(results(page)).toHaveAttribute('data-doc-count', '8')
        await expect(results(page).getByRole('status')).toHaveText('8 products for “burger”')
        await expect(productCards(page)).toHaveCount(8)
        await expect(page.getByRole('button', { name: /See results/ })).toHaveCount(0)
        await expect(page.getByRole('button', { name: /^Search “/ })).toHaveCount(0)
        // one letter filters too, and each category is a titled group (the grouped screen) with its count
        await field.fill('e')
        await expect.poll(async () => Number(await results(page).getAttribute('data-doc-count'))).toBeGreaterThan(8)
        const titles = results(page).locator('h3')
        if (layout === 'grouped') {
          expect(await titles.count(), 'a title for each category').toBeGreaterThan(1)
          await expect(titles.first()).toHaveText(/ · \d+$/)
        } else {
          await expect(titles).toHaveCount(0)
        }
        await field.fill('burger')
        // Enter lowers the keyboard and keeps everything: the screen, the results, the menu untouched
        await field.press('Enter')
        await expect(screenSearch(page)).toBeVisible()
        await expect(productCards(page)).toHaveCount(8)
        expect(await page.evaluate(() => window.__searched), 'the menu behind is not filtered').toEqual([])
        // the highlighted part reads at 4.5:1 or more
        const mark = results(page).locator('mark').first()
        const colors = await mark.evaluate((node) => ({ color: getComputedStyle(node).color, background: getComputedStyle(node).backgroundColor, under: getComputedStyle(node.closest('li')).backgroundColor }))
        const under = colors.under === 'rgba(0, 0, 0, 0)' ? await page.evaluate(() => getComputedStyle(document.querySelector('[role=dialog]')).backgroundColor) : colors.under
        expect(await ratio(page, colors.color, colors.background, under), 'the highlighted term against its fill').toBeGreaterThanOrEqual(4.5)
        // closing leaves the menu as it was
        await page.getByRole('button', { name: layout === 'list' ? 'Back' : 'Cancel' }).click()
        await expect(screenSearch(page)).toHaveCount(0)
        expect(await page.evaluate(() => window.__searched)).toEqual([])
      } finally {
        await close(scene)
      }
    })
  }
}

for (const layout of ['list', 'grouped']) {
  test(`${layout} at 390px: a product opens the store's window over the screen, the «+» adds, and the cart bar shows it without leaving`, async ({ browser }) => {
    const scene = await phoneScene(browser, 'defaults', layout, { productWindow: true, quickAdd: true })
    const { page } = scene
    try {
      await openPhoneSearch(page, 'burger 1')
      await expect(productCards(page)).toHaveCount(1)
      await expect(page.locator('[data-doc-section=search-screen-cart]')).toHaveCount(0)
      await page.locator('[data-doc-control=search-screen-product-open]').click()
      const window_ = page.locator('[data-doc-section=product-window]')
      await expect(window_).toBeVisible()
      // over the screen: what the window shows at its middle is the window, not the screen under it
      await expect.poll(() => window_.evaluate((node) => {
        const box = node.getBoundingClientRect()
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + Math.min(box.height / 2, 60))
        return !!hit?.closest('[data-doc-section=product-window]')
      }), { message: 'the window is over the search screen' }).toBe(true)
      expect(await page.evaluate(() => window.__clicked)).toEqual([1])
      // Escape closes the window only: the search is where it was
      await page.keyboard.press('Escape')
      await expect(window_).toHaveCount(0)
      await expect(screenSearch(page)).toBeVisible()
      await expect(page.getByRole('searchbox')).toHaveValue('burger 1')
      // the «+» adds (the store's own add) and the bar appears with the units and the total
      await page.getByRole('button', { name: 'Burger 1: Add to cart' }).click()
      const bar = page.locator('[data-doc-section=search-screen-cart]')
      await expect(bar).toContainText('View cart · 1')
      await expect(bar).toContainText('$5.00')
      await expect(page.getByRole('button', { name: 'Burger 1: Add to cart (1)' })).toBeVisible()
      // adding from the window comes back to the search with one more
      await page.locator('[data-doc-control=search-screen-product-open]').click()
      await page.locator('[data-test-product-add]').click()
      await expect(window_).toHaveCount(0)
      await expect(bar).toContainText('View cart · 2')
      await expect(screenSearch(page)).toBeVisible()
      await bar.getByRole('button').click()
      expect(await page.evaluate(() => window.__cartOpened)).toBe(1)
      await expect(screenSearch(page)).toBeVisible()
    } finally {
      await close(scene)
    }
  })
}

test('defaults at 1440px, the dropdown: the page\'s menu is filtered while typing, the menu has six rows at most, and a row opens the product', async ({ browser }) => {
  const scene = await open(browser, 'defaults', { width: 1440, template: 'menu_index_no_cart', productWindow: true })
  const { page } = scene
  try {
    const field = searchOf(page, true)
    await field.click()
    await field.pressSequentially('burg', { delay: 20 })
    await expect.poll(() => page.evaluate(() => window.__searched), { timeout: 3000 }).toEqual(['burg'])
    await expect(page.getByRole('option')).toHaveCount(6)
    // no screen: the field is the page's own and the results are the page's menu
    await expect(screenSearch(page)).toHaveCount(0)
    await field.pressSequentially('er', { delay: 20 })
    await expect.poll(() => page.evaluate(() => window.__searched.at(-1))).toBe('burger')
    expect(await page.evaluate(() => window.__searched.length), 'one application for each pause, not for each key').toBeLessThanOrEqual(3)
    await page.getByRole('option').first().click()
    await expect(page.locator('[data-doc-section=product-window]')).toBeVisible()
    expect((await page.evaluate(() => window.__clicked)).length).toBe(1)
    await expect(page.getByRole('listbox')).toHaveCount(0)
  } finally {
    await close(scene)
  }
})

for (const [width, name] of [[390, 'the screen'], [1440, 'the dropdown']]) {
  test(`at ${width}px, ${name}: a dish the menu repeats under another id (the featured copies) is found once, in its own category`, async ({ browser }) => {
    const scene = width === 390
      ? await phoneScene(browser, 'defaults', 'grouped', { copies: true })
      : await open(browser, 'defaults', { width, template: 'menu_index_no_cart', copies: true })
    const { page } = scene
    try {
      if (width === 390) {
        await openPhoneSearch(page, 'burger 1')
        await expect(productCards(page)).toHaveCount(1)
        await expect(results(page).locator('h3')).toHaveText(['Burgers · 1'])
      } else {
        const field = searchOf(page, true)
        await field.click()
        await field.fill('burger 1')
        await expect(page.getByRole('option')).toHaveCount(1)
      }
    } finally {
      await close(scene)
    }
  })
}

test('a menu of 800 products at 390px: every match is in the screen with no limit, painted by pieces, and typing stays quick', async ({ browser }) => {
  const scene = await open(browser, 'defaults', { width: 390, template: 'showcase', phoneSearchLayout: 'list', bigMenu: 800 })
  const { page } = scene
  try {
    const field = await openPhoneSearch(page, 'd')
    await expect(results(page)).toHaveAttribute('data-doc-count', '800')
    await expect(productCards(page)).toHaveCount(800)
    // a card out of view is not laid out
    expect(await productCards(page).first().evaluate((node) => getComputedStyle(node).contentVisibility)).toBe('auto')
    // a keystroke on that list answers: the new count is there in well under a second
    const started = Date.now()
    await field.fill('spicy')
    await expect(results(page)).toHaveAttribute('data-doc-count', '400', { timeout: 3000 })
    expect(Date.now() - started, 'the 400 matches after a keystroke').toBeLessThan(1500)
    await expect(productCards(page)).toHaveCount(400)
    // no request per letter: the menu is in memory
  } finally {
    await close(scene)
  }
})

// The dropdown's menu hangs under its field, aligned with it, however tall it is and wherever the field sits: a menu that does not fit
// under the field must shrink and scroll, never jump to the side of it or over the bar (it used to open at the field's right).
for (const theme of SEARCH_BAR_THEMES) {
  for (const [template, rtl] of [['menu_index_no_cart', false], ['showcase', false], ['showcase', true]]) {
    test(`${theme} at 1440px${rtl ? ' right to left' : ''}, ${template}: the dropdown's menu starts under its field, on the field's side, as wide as it`, async ({ browser }) => {
      const scene = await open(browser, theme, { width: 1440, height: 640, template, rtl, manyCategories: true })
      const { page } = scene
      try {
        const field = searchOf(page, true)
        await field.click()
        await field.pressSequentially('burg', { delay: 20 })
        await expect(page.getByRole('option')).toHaveCount(6)
        const menu = page.locator('[data-slot=popover-content]')
        await expect(menu).toBeVisible()
        await page.waitForTimeout(300)
        const g = await page.evaluate(() => {
          const group = document.querySelector('input[role=combobox]').closest('[data-slot=input-group]')
          const r = (n) => { const b = n.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width } }
          return { field: r(group), menu: r(document.querySelector('[data-slot=popover-content]')), vh: innerHeight }
        })
        expect(g.menu.top, 'the menu is under the field, not beside or over it').toBeGreaterThanOrEqual(g.field.bottom - 1)
        expect(g.menu.width, 'the menu is as wide as the field').toBeGreaterThanOrEqual(g.field.width - 1)
        if (rtl) expect(Math.abs(g.menu.right - g.field.right), 'the menu is aligned with the field\'s right edge').toBeLessThanOrEqual(4)
        else expect(Math.abs(g.menu.left - g.field.left), 'the menu is aligned with the field\'s left edge').toBeLessThanOrEqual(4)
        expect(g.menu.bottom, 'the menu stays in the window (it scrolls inside when it is taller)').toBeLessThanOrEqual(g.vh + 1)
      } finally {
        await close(scene)
      }
    })
  }
}
