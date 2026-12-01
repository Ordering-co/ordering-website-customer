import { expect, test } from '@playwright/test'
import {
  ADD, CHIP, LAYOUTS, STATUS, STORES, WIDTHS,
  buildProductModalFixture, close, headerOf, noOverflow, openWindow, pick, translations
} from './product-modal-test-utils.js'

let open
test.beforeAll(async () => {
  test.setTimeout(180000)
  open = await buildProductModalFixture()
})

test('M1: every explicit tab activation navigates exactly once', async ({ browser }) => {
  for (const layout of ['card', 'showcase']) {
    const scene = await open(browser, 'defaults', { layout, state: 'many' })
    const { page } = scene
    await openWindow(scene)
    for (const [name, id, via] of [['Ingredients', 'ingredients', 'click'], ['Filling', 'id_11', 'Enter'], ['Filling', 'id_11', 'click']]) {
      const tab = page.getByRole('tab', { name, exact: true })
      await page.evaluate(() => { window.__scrolls = [] })
      if (via === 'click') await tab.click()
      else await tab.press(via)
      await expect(page.locator('#' + id)).toBeFocused({ timeout: 750 })
      expect(await page.evaluate(() => window.__scrolls)).toHaveLength(1)
    }
    await close(scene)
  }
})

test('M2: folded options stay outside keyboard and accessibility navigation', async ({ browser }) => {
  for (const layout of LAYOUTS) {
    for (const reducedMotion of ['reduce', 'no-preference']) {
      const scene = await open(browser, { components: { product_option: { base: { collapsed: 'all' } } } }, { layout, state: 'choosing', reducedMotion })
      const { page } = scene
      await openWindow(scene)
      const heading = page.getByRole('button', { name: 'Filling', exact: true })
      const inside = () => page.evaluate(() => !!document.activeElement.closest('#content_11'))
      await heading.focus()
      await page.keyboard.press('Tab')
      expect(await inside()).toBe(false)
      await page.keyboard.press('Shift+Tab')
      expect(await inside()).toBe(false)
      await expect(page.getByRole('radio', { name: 'Paneer' })).toHaveCount(0)
      await heading.press('Enter')
      const choice = page.getByRole('radio', { name: 'Paneer' })
      await choice.focus()
      await expect(choice).toBeFocused()
      await heading.evaluate(button => button.click())
      await expect(heading).toBeFocused()
      await expect(page.getByRole('radio', { name: 'Paneer' })).toHaveCount(0)
      await close(scene)
    }
  }
})

test('M4: the invalid group lands below the phone handle even without navigation', async ({ browser }) => {
  for (const [layout, state] of [['card', 'required'], ['showcase', 'many'], ['sheet', 'many']]) {
    const scene = await open(browser, { visibility: { 'product.navigation': false } }, { width: 390, layout, state, hasTouch: true })
    const { page } = scene
    await openWindow(scene)
    await expect(page.locator('[data-doc-section=product-navigation]')).toHaveCount(0)
    // Give the browser sufficient space below the target to expose the exact scroll offset.
    await page.locator('[data-doc-section=product-options]').evaluate(el => { el.style.minHeight = '1200px' })
    await page.locator(ADD).click()
    await expect(page.locator('#id_11')).toBeFocused()
    const hit = await page.locator('#id_11 h3').evaluate(heading => {
      const handle = heading.closest('[role=dialog]').querySelector('[data-slot=sheet-handle]')
      const handleHeight = parseFloat(getComputedStyle(handle, '::after').minHeight)
      const top = heading.getBoundingClientRect().top
      const x = handle.getBoundingClientRect().width / 2
      return { clear: top >= handle.getBoundingClientRect().top + handleHeight, intercepts: handle.contains(document.elementFromPoint(x, top + 1)) }
    })
    expect(hit).toEqual({ clear: true, intercepts: false })
    await close(scene)
  }
})

test('M6: gallery thumbnails select by keyboard and arrows reach 44px', async ({ browser }) => {
  const hidden = await open(browser, { visibility: { 'product.gallery_arrows': false } }, { layout: 'showcase', state: 'gallery' })
  await openWindow(hidden)
  const thumbs = hidden.page.locator('.product-thumb').getByRole('button')
  await expect(thumbs).toHaveCount(4, { timeout: 750 })
  await thumbs.nth(2).press('Enter')
  await expect(thumbs.nth(2)).toHaveAttribute('aria-current', 'true')
  await expect(hidden.page.locator('.mySwiper2 .swiper-slide').nth(2)).toHaveClass(/swiper-slide-active/)
  await close(hidden)

  for (const width of [390, 1024]) {
    const scene = await open(browser, 'defaults', { layout: 'card', state: 'gallery', width, hasTouch: true, isMobile: true })
    await openWindow(scene)
    const target = scene.page.locator('.mySwiper2').getByRole('button', { name: 'Next' })
    const area = await target.evaluate(button => {
      const { x, y, width, height } = button.getBoundingClientRect()
      const centerX = x + width / 2
      const centerY = y + height / 2
      return [[-21.5, 0], [21.5, 0], [0, -21.5], [0, 21.5]]
        .map(([dx, dy]) => button.contains(document.elementFromPoint(centerX + dx, centerY + dy)))
    })
    expect(area).toEqual([true, true, true, true])
    await close(scene)
  }
})

test('M7: showcase follows the new scroller when the placeholder changes', async ({ browser }) => {
  const noImage = { visibility: { 'product.dummy_image': false } }
  const withImage = { visibility: { 'product.dummy_image': true } }
  const scene = await open(browser, noImage, { layout: 'showcase', state: 'placeholder' })
  const { page } = scene
  await openWindow(scene)
  const active = page.locator(CHIP + '[aria-current="true"]')
  const scroll = async (end) => {
    await page.locator('[data-doc-section=product-details]').evaluate((details, atEnd) => {
      let scroller = details.parentElement
      while (getComputedStyle(scroller).overflowY !== 'auto') scroller = scroller.parentElement
      scroller.scrollTop = atEnd ? scroller.scrollHeight : 0
    }, end)
  }
  await expect(active).toHaveText('Ingredients')
  await page.evaluate(values => window.setTheme(values), withImage)
  await expect(page.locator('.mySwiper2')).toBeVisible()
  await scroll(true)
  await expect(active).toHaveText('Extras', { timeout: 750 })
  await page.evaluate(values => window.setTheme(values), noImage)
  await expect(page.locator('.mySwiper2')).toHaveCount(0)
  await scroll(true)
  await expect(active).toHaveText('Extras', { timeout: 750 })
  await scroll(false)
  await expect(active).toHaveText('Ingredients', { timeout: 750 })
  await close(scene)
})

test('B1: gallery arrows mirror in RTL and retain their action', async ({ browser }) => {
  const scene = await open(browser, 'defaults', { layout: 'showcase', state: 'gallery', rtl: true })
  const { page } = scene
  await openWindow(scene)
  const photo = page.locator('.mySwiper2')
  const prev = photo.getByRole('button', { name: 'Previous' })
  const next = photo.getByRole('button', { name: 'Next' })
  expect((await prev.boundingBox()).x).toBeGreaterThan((await next.boundingBox()).x)
  await expect(prev.locator('svg')).toHaveClass(/lucide-chevron-right/)
  await expect(next.locator('svg')).toHaveClass(/lucide-chevron-left/)
  await next.click()
  await expect(photo.locator('.swiper-slide').nth(1)).toHaveClass(/swiper-slide-active/)
  await prev.click()
  await expect(photo.locator('.swiper-slide').first()).toHaveClass(/swiper-slide-active/)
  await close(scene)
})

test('B2: an invalid add starts and restarts the actual pulse, unless motion is reduced', async ({ browser }) => {
  const theme = { tokens: { motion_style: { enabled: true } }, components: { product_option: { base: { animated: true, speed: 400 } } } }
  const scenes = [
    { layout: 'card', width: 390, state: 'required' },
    { layout: 'card', width: 390, state: 'many' },
    { layout: 'showcase', state: 'pending' },
    { layout: 'sheet', state: 'pending' },
    { layout: 'steps', state: 'pending' }
  ]
  for (const options of scenes) {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const scene = await open(browser, theme, { ...options, reducedMotion })
      const { page } = scene
      await openWindow(scene)
      const group = page.locator('#id_11')
      const header = group.getByRole('heading', { name: 'Filling' })
      const sceneLabel = `${options.layout}, ${options.state}, ${reducedMotion}`
      await group.evaluate(node => {
        window.__pulses = 0
        node.addEventListener('animationstart', event => {
          if (event.target.parentElement === node) window.__pulses += 1
        })
      })
      const pulses = () => page.evaluate(() => window.__pulses)
      await page.locator(ADD).click()
      await expect(group).toBeFocused()
      if (reducedMotion === 'reduce') {
        await expect(group).not.toHaveAttribute('data-just-snapped', 'true')
        expect(await pulses()).toBe(0)
      } else {
        await expect(group).toHaveAttribute('data-just-snapped', 'true', { timeout: 750 })
        await expect.poll(pulses).toBe(1)
        await expect(header, `${sceneLabel}: first attempt scroll settles`).toBeInViewport()
        await page.locator(ADD).click()
        await expect.poll(pulses).toBe(2)
      }
      await expect(header, `${sceneLabel}: invalid group is visible`).toBeInViewport()
      await close(scene)
    }
  }
})

test('R2-05: the visible preview uses compiled defaults and valid picker choices', async ({ browser }) => {
  const scene = await open(browser, 'defaults', { layout: 'unknown-layout', missing: 'unknown-mode', state: 'pending' })
  const { page } = scene
  await openWindow(scene)
  const form = page.locator('[data-doc-section=product-customization]')
  const action = form.locator(ADD)
  const expectDefault = async () => {
    await expect(form).toHaveAttribute('data-doc-layout', 'card')
    await expect(action).toContainText('Add to cart')
  }
  await expectDefault()
  await page.evaluate(() => window.configure({ layout: null, missing: null }))
  await expectDefault()
  await page.evaluate(() => window.configure({ layout: 'steps', missing: 'guide' }))
  await expect(form).toHaveAttribute('data-doc-layout', 'steps')
  await expect(action).toContainText('Choose Filling')
  await close(scene)
})

test('R2-03: the two-photo gallery works by keyboard with no arrows or thumbnails', async ({ browser }) => {
  for (const rtl of [false, true]) {
    const scene = await open(browser, { visibility: { 'product.gallery_arrows': false } }, { layout: 'card', state: 'two-photos', rtl })
    const { page } = scene
    await openWindow(scene)
    const gallery = page.locator('.mySwiper2')
    await expect(page.locator('.product-thumb')).toHaveCount(0)
    await expect(gallery.getByRole('button')).toHaveCount(0)
    await expect(gallery).toHaveAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight')
    const closeButton = page.getByRole('button', { name: 'Close' })
    await closeButton.focus()
    // Favorite and Share precede the independently focusable image gallery.
    for (let tab = 0; tab < 3; tab++) await page.keyboard.press('Tab')
    await expect(gallery).toBeFocused()
    await gallery.press(rtl ? 'ArrowLeft' : 'ArrowRight')
    await expect(gallery.locator('.swiper-slide').nth(1)).toHaveClass(/swiper-slide-active/)
    await gallery.press(rtl ? 'ArrowRight' : 'ArrowLeft')
    await expect(gallery.locator('.swiper-slide').first()).toHaveClass(/swiper-slide-active/)
    await close(scene)
  }
})

test('R2-04: first and last gallery thumbnails keep a 44px pointer area and the themed gap', async ({ browser }) => {
  for (const theme of ['defaults', { components: { product_modal: { base: { thumb_gap: 96, thumb_size: 40 } } } }]) {
    const scene = await open(browser, theme, { layout: 'card', state: 'gallery', width: 390, hasTouch: true, isMobile: true })
    const { page } = scene
    await openWindow(scene)
    const thumbnails = page.locator('.product-thumb').getByRole('button')
    const hitWidthAndHeight = async button => button.evaluate(el => {
      const { left, top, width, height } = el.getBoundingClientRect()
      return [[-21.5, 0], [21.5, 0], [0, -21.5], [0, 21.5]].map(([x, y]) =>
        el.contains(document.elementFromPoint(left + width / 2 + x, top + height / 2 + y)))
    })
    await expect.poll(() => hitWidthAndHeight(thumbnails.first())).toEqual([true, true, true, true])
    if (typeof theme === 'object') {
      const [first, second] = await Promise.all([thumbnails.first().boundingBox(), thumbnails.nth(1).boundingBox()])
      expect(second.x - first.x - first.width).toBeCloseTo(96, 1)
    }
    await thumbnails.last().focus()
    await expect.poll(() => hitWidthAndHeight(thumbnails.last())).toEqual([true, true, true, true])
    await noOverflow(page, 'the themed thumbnail strip')
    await close(scene)
  }
})

for (const layout of ['card', 'steps']) {
  test(`R2-06: ${layout} on a phone edits above the cart drawer and restores focus`, async ({ browser }) => {
    const scene = await open(browser, 'defaults', { width: 390, hasTouch: true, isMobile: true })
    const { page } = scene
    await page.evaluate(layout => window.mountCartDrawer(layout), layout)
    const drawer = page.locator('[data-doc-section=cart-popover][data-side=right]')
    const edit = drawer.getByRole('button', { name: 'Edit product' })
    await edit.click()
    const editor = page.locator('[data-doc-section=product-edit-dialog]')
    await expect(editor).toHaveAttribute('data-side', layout === 'card' ? 'bottom' : 'right')
    const update = editor.getByRole('button', { name: 'Update' })
    await update.click({ timeout: 2500 })
    const alert = page.locator('[data-doc-section=product-alert]')
    await alert.getByRole('button', { name: 'Accept' }).click({ timeout: 2500 })
    await expect(alert).not.toBeVisible()
    await expect(update).toBeFocused()
    await update.click()
    await expect(alert).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(alert).not.toBeVisible()
    await expect(editor).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(editor).not.toBeVisible()
    await expect(drawer).toBeVisible()
    await expect(edit).toBeFocused()
    await close(scene)
  })
}

test('Z5 M1: option error geometry stays fixed across theme scales', async ({ browser }) => {
  for (const [thin, md, enabled, reducedMotion] of [
    [0, 8, true, 'no-preference'],
    [1, 12, true, 'reduce'],
    [4, 20, false, 'no-preference'],
    [4, 20, true, 'no-preference']
  ]) {
    const scene = await open(browser, {
      tokens: { border: { thin }, space: { md }, motion_style: { enabled } },
      components: { product_option: { base: { background: '#f4ece0', border: null, animated: true, speed: 400 } } }
    }, { state: 'required', reducedMotion })
    const { page } = scene
    await openWindow(scene)
    const group = page.locator('#id_11')
    await expect.soft(group).toHaveCSS('border-top-width', '1px')
    await expect(group).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)')
    await page.locator(ADD).click()
    const shouldAnimate = enabled && reducedMotion === 'no-preference'
    if (shouldAnimate) {
      await expect(group).toHaveAttribute('data-just-snapped', 'true')
      const shadow = await group.evaluate(node => {
        const header = node.firstElementChild
        const [pulse] = header.getAnimations()
        pulse.pause()
        pulse.currentTime = pulse.effect.getTiming().duration * 0.7
        return getComputedStyle(header).boxShadow
      })
      expect.soft(shadow).toMatch(/0px 0px 0px 12px$/)
    } else {
      await expect(group).not.toHaveAttribute('data-just-snapped', 'true')
    }
    await close(scene)
  }
})

test('Z5 M2: the weight unit keeps its inner measure as the themed outline changes', async ({ browser }) => {
  const border = width => ({ width, style: 'solid', color: '#222222' })
  const theme = {
    tokens: { border: { thin: 1 } },
    components: { chip: { base: { border: border(2) }, variants: { default: { states: { selected: { border: border(4) } } } }, sizes: { sm: { padding_x: 12 } } } },
    platforms: { mobile_web: { components: { chip: { variants: { default: { states: { selected: { border: border(6) } } } } } } } }
  }
  for (const [width, rtl, selectedPadding, selectedBorder] of [[390, true, '7px', '6px'], [1440, false, '9px', '4px']]) {
    const scene = await open(browser, theme, { width, rtl, state: 'weight', layout: 'card' })
    const { page } = scene
    await openWindow(scene)
    const pieces = page.getByRole('button', { name: 'pcs', exact: true })
    const kg = page.getByRole('button', { name: 'kg', exact: true })
    const measure = chip => chip.evaluate(button => {
      const css = getComputedStyle(button)
      return [button.getBoundingClientRect().width, css.paddingInlineStart, css.borderInlineStartWidth]
    })
    await expect(pieces).toHaveAttribute('aria-pressed', 'true')
    const selected = await measure(pieces)
    expect.soft(selected.slice(1)).toEqual([selectedPadding, selectedBorder])
    await kg.focus()
    await page.keyboard.press('Space')
    await expect(kg).toHaveAttribute('aria-pressed', 'true')
    await expect(pieces).toHaveAttribute('aria-pressed', 'false')
    const cleared = await measure(pieces)
    expect.soft(cleared).toEqual([selected[0], '11px', '2px'])
    await close(scene)
  }
})

test('Z5 M3: short weight units have separate 44px hit targets', async ({ browser }) => {
  const theme = { components: { chip: { sizes: { sm: { padding_x: 0 } } } } }
  for (const hasTouch of [false, true]) {
    for (const rtl of [false, true]) {
      const scene = await open(browser, theme, { width: 390, hasTouch, rtl, state: 'weight', layout: 'card' })
      const { page } = scene
      await openWindow(scene)
      const units = ['pcs', 'kg'].map(name => page.getByRole('button', { name, exact: true }))
      const centers = await Promise.all(units.map(async unit => {
        const box = await unit.boundingBox()
        expect(box.width).toBeLessThan(44)
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      }))
      expect.soft(Math.abs(centers[0].x - centers[1].x)).toBeGreaterThanOrEqual(44)
      for (const i of [1, 0]) {
        // Switching units also changes the adjacent quantity text and can shift the row.
        const box = await units[i].boundingBox()
        const x = box.x + box.width / 2
        const y = box.y + box.height / 2
        const points = [[x - 21.5, y], [x + 21.5, y], [x, y - 21.5], [x, y + 21.5]]
        for (const point of points) {
          const hit = await units[i].evaluate((el, [x, y]) => {
            const found = document.elementFromPoint(x, y)
            const after = getComputedStyle(el, '::after')
            return { matches: el.contains(found), found: found?.tagName, overflow: getComputedStyle(el).overflow, minWidth: after.minWidth, minHeight: after.minHeight }
          }, point)
          expect.soft(hit.matches, JSON.stringify({ hasTouch, rtl, i, point, ...hit })).toBe(true)
        }
        if (hasTouch) await page.touchscreen.tap(x, y - 21.5)
        else await page.mouse.click(x, y - 21.5)
        await expect.soft(units[i]).toHaveAttribute('aria-pressed', 'true', { timeout: 700 })
        await expect.soft(units[1 - i]).toHaveAttribute('aria-pressed', 'false', { timeout: 700 })
      }
      await close(scene)
    }
  }
})

test('Z5 B2: a hidden product divider takes no room (no box, no height of its own)', async ({ browser }) => {
  const scene = await open(browser, { components: { divider: { variants: { band: { line: null } } } } })
  const { page } = scene
  await openWindow(scene)
  const band = page.locator('[data-doc-section=product-details] + div')
  await expect(band).toHaveCSS('display', 'none')
  expect(await band.boundingBox()).toBeNull()
})

test('Z5 B3: steps favorite keeps its compact geometry and focus boundary', async ({ browser }) => {
  const theme = { components: { favorite: { base: { color: '#2563eb' } } } }
  for (const width of WIDTHS) {
    const scene = await open(browser, theme, { width, height: 480, layout: 'steps', state: 'many' })
    const { page } = scene
    await openWindow(scene)
    const photo = page.locator('[data-doc-section=product-image] .favorite')
    await photo.focus()
    await expect(photo).toBeFocused()
    await page.locator('[data-doc-section=product-details]').evaluate(details => {
      let scroller = details.parentElement
      while (getComputedStyle(scroller).overflowY !== 'auto') scroller = scroller.parentElement
      scroller.scrollTop = scroller.scrollHeight
    })
    const compact = page.locator('[data-doc-section=product-steps-bar][data-compact=true]').getByRole('button', { name: 'Favorite' })
    await expect(photo).toHaveAttribute('inert', '')
    await expect(compact).toHaveCSS('border-top-width', '1px')
    await expect(compact).toHaveCSS('line-height', '40px')
    await expect(compact.locator('svg')).toHaveCSS('color', 'rgb(37, 99, 235)')
    await compact.focus()
    await expect(compact).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.locator('#opener')).toBeFocused()
    await close(scene)
  }
})

test('Z5 R2-M02: mobile steps uses the themed thumbnail padding without hiding the rail actions', async ({ browser }) => {
  for (const theme of ['defaults', 'grill']) {
    const scene = await open(browser, theme, { width: 390, height: 650, layout: 'steps', state: 'gallery' })
    const { page } = scene
    await openWindow(scene)
    const rail = page.locator('.product-thumb')
    await expect(rail).toHaveCSS('padding-top', '32px')
    await expect(rail).toHaveCSS('padding-bottom', '32px')
    const thumbnail = rail.getByRole('button', { name: 'Product video 1' })
    await thumbnail.focus()
    await page.keyboard.press('Enter')
    await expect(thumbnail).toHaveAttribute('aria-current', 'true')
    await noOverflow(page, 'the mobile steps dialog')
    await close(scene)
  }
})

for (const theme of ['defaults', 'grill']) {
  for (const width of WIDTHS) {
    test(`Z5 R2-B02: the authenticated empty address action fits in ${theme} at ${width}px`, async ({ browser }) => {
      for (const layout of LAYOUTS) {
        const scene = await open(browser, theme, { width, layout, state: 'no-address' })
        const { page } = scene
        await openWindow(scene)
        const address = page.locator('#address_control').getByRole('button', { name: 'Add New Address' })
        await expect(address).toHaveAttribute('data-slot', 'button')
        const fit = await address.evaluate(button => {
          const label = button.querySelector('span > span')
          return {
            clip: label.scrollWidth - label.clientWidth,
            button: button.getBoundingClientRect().width,
            parent: button.parentElement.getBoundingClientRect().width
          }
        })
        expect.soft(fit.clip, `${layout}: ${JSON.stringify(fit)}`).toBeLessThanOrEqual(1)
        await address.focus()
        await expect(address).toBeFocused()
        await noOverflow(page, `${layout} address action`)
        await close(scene)
      }
    })
  }
}

const pricedLocales = ['es', 'fr', 'it', 'de', 'pt', 'nl', 'el', 'bg']
const pricedScenes = [
  ...[320, 390].flatMap(width => pricedLocales.map(locale => ({ theme: 'defaults', width, locale }))),
  ...STORES.map(theme => ({ theme, width: 1440, locale: 'nl' })),
  ...['grill', 'cafe'].map(theme => ({ theme, width: 390, locale: 'nl' })),
  { theme: 'defaults', width: 320, locale: 'ar', rtl: true }
]

for (const { theme, width, locale, rtl } of pricedScenes) {
  test(`Audit N1: ${theme} ${width}px ${locale} shows the entire priced cart action`, async ({ browser }) => {
    const label = translations.ADD_TO_CART[locale]
    for (const layout of LAYOUTS) {
      const scene = await open(browser, theme, { width, locale, layout, rtl })
      const { page } = scene
      await openWindow(scene)
      const action = page.locator(ADD)
      const price = '$6.50'
      await expect(action).toHaveAccessibleName(`${label} ${price}`)
      await expect(page.locator('[data-doc-control=product-quantity]')).toHaveValue('1')
      const fits = await action.evaluate((button, texts) => {
        const bounds = button.getBoundingClientRect()
        return texts.map(text => {
          const node = [...button.querySelectorAll('span')].find(span => span.childElementCount === 0 && span.textContent === text)
          if (!node) return false
          const range = document.createRange()
          range.selectNodeContents(node)
          return node.scrollWidth <= node.clientWidth + 1 && [...range.getClientRects()].every(rect =>
            rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1 &&
            rect.top >= bounds.top - 1 && rect.bottom <= bounds.bottom + 1
          )
        })
      }, [label, price])
      expect.soft(fits, layout).toEqual([true, true])
      await noOverflow(page, `${layout} cart action`)
      await close(scene)
    }
  })
}

const assertFocusAboveProductActions = async (target) => {
  await expect(target).toBeFocused()
  await expect.poll(() => target.evaluate(el => {
    const actions = el.closest('[role=dialog]').querySelector('[data-doc-section=product-actions]')
    const rect = el.getBoundingClientRect()
    const hits = [0.2, 0.5, 0.8].flatMap(x => [0.2, 0.5, 0.8].map(y =>
      el.contains(document.elementFromPoint(rect.left + rect.width * x, rect.top + rect.height * y))
    ))
    return {
      focusVisible: el.matches(':focus-visible'),
      aboveFooter: rect.bottom <= actions.getBoundingClientRect().top + 1,
      hits: hits.filter(Boolean).length
    }
  })).toEqual({ focusVisible: true, aboveFooter: true, hits: 9 })
}

const tabTo = async (page, target) => {
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press('Tab')
    if (await target.evaluate(el => el === document.activeElement)) return
  }
  await expect(target).toBeFocused()
}

const footerGeometry = (actions) => actions.evaluate(footer => {
  let scroller = footer.parentElement
  while (getComputedStyle(scroller).overflowY !== 'auto') scroller = scroller.parentElement
  return {
    height: footer.getBoundingClientRect().height,
    inset: parseFloat(getComputedStyle(scroller).scrollPaddingBlockEnd)
  }
})

const assertMeasuredFooterInset = (actions) => expect.poll(async () => {
  const { height, inset } = await footerGeometry(actions)
  return Math.abs(inset - height)
}).toBeLessThan(1)

for (const theme of STORES) {
  for (const width of WIDTHS) {
    for (const layout of LAYOUTS) {
      test(`Audit N2: ${theme} ${width}px ${layout} keeps keyboard focus above the sticky footer`, async ({ browser }) => {
        const scene = await open(browser, theme, { width, layout, state: 'pending' })
        const { page } = scene
        await openWindow(scene)
        const status = page.locator(STATUS)
        const actions = page.locator('[data-doc-section=product-actions]')
        const closingOption = layout === 'steps'
          ? page.locator('#step_ingredients h3 button')
          : page.locator('[data-doc-suboption-id="133"]')
        const disclosure = page.getByRole('button', { name: 'Additional instructions' })
        const instructions = page.getByRole('textbox', { name: 'Additional instructions' })
        for (const pending of [true, false]) {
          if (pending) await expect(status).toHaveText('Still to choose: Filling and 1 more')
          else {
            await pick(scene, 11, 111)
            if (layout === 'steps') await expect(headerOf(page, 12)).toHaveAttribute('aria-expanded', 'true')
            await pick(scene, 12, 121)
            await expect(status).toBeEmpty()
          }
          await assertMeasuredFooterInset(actions)
          await tabTo(page, closingOption)
          await assertFocusAboveProductActions(closingOption)
          await tabTo(page, disclosure)
          await assertFocusAboveProductActions(disclosure)
          await page.keyboard.press('Enter')
          await expect(disclosure).toHaveAttribute('aria-expanded', 'true')
          await page.keyboard.press('Tab')
          await assertFocusAboveProductActions(instructions)
          await page.keyboard.press('Shift+Tab')
          await assertFocusAboveProductActions(disclosure)
          await page.keyboard.press('Enter')
          await expect(disclosure).toHaveAttribute('aria-expanded', 'false')
          await assertFocusAboveProductActions(disclosure)
          await expect(instructions).toBeHidden()
        }
        await close(scene)
      })
    }
  }
}

test('Audit N2: a multiline Dutch footer at 320px releases space when required choices are complete', async ({ browser }) => {
  const instructionLabel = translations.ADDITIONAL_INSTRUCTIONS.nl
  const scene = await open(browser, 'defaults', {
    width: 320,
    layout: 'card',
    locale: 'nl',
    state: 'pending',
    messageOverrides: {
      ADDITIONAL_INSTRUCTIONS: instructionLabel,
      STILL_TO_CHOOSE_AND_MORE: 'Maak eerst een keuze voor _name_. Daarna moet je nog _count_ andere verplichte keuze maken voordat je dit gerecht aan je winkelwagen kunt toevoegen.'
    }
  })
  const { page } = scene
  await openWindow(scene)
  const status = page.locator(STATUS)
  const actions = page.locator('[data-doc-section=product-actions]')
  const lastOption = page.locator('[data-doc-suboption-id="133"]')
  const disclosure = page.getByRole('button', { name: instructionLabel })
  const textbox = page.getByRole('textbox', { name: instructionLabel })

  await expect(page.locator(ADD)).toHaveAccessibleName(`${translations.ADD_TO_CART.nl} $6.50`)
  expect(await status.evaluate(node => {
    const range = document.createRange()
    range.selectNodeContents(node)
    return range.getClientRects().length
  })).toBeGreaterThan(1)
  await assertMeasuredFooterInset(actions)
  const { height: pendingHeight } = await footerGeometry(actions)

  for (const pending of [true, false]) {
    if (!pending) {
      await pick(scene, 11, 111)
      await pick(scene, 12, 121)
      await expect(status).toBeEmpty()
      await expect.poll(async () => (await footerGeometry(actions)).height).toBeLessThan(pendingHeight)
      await assertMeasuredFooterInset(actions)
    }
    await tabTo(page, lastOption)
    await assertFocusAboveProductActions(lastOption)
    await tabTo(page, disclosure)
    await assertFocusAboveProductActions(disclosure)
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    await assertFocusAboveProductActions(textbox)
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Enter')
    await expect(textbox).toBeHidden()
    await assertFocusAboveProductActions(disclosure)
  }
  await close(scene)
})

for (const theme of ['defaults', 'grill']) {
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    for (const layout of ['showcase', 'sheet']) {
      test(`V02: ${layout} exposes its final shortcut without covering the close · ${theme} ${width}`, async ({ browser }) => {
        const scene = await open(browser, theme, { width, height, layout, state: 'many' })
        const { page } = scene
        try {
          await openWindow(scene)
          const nav = page.locator('[data-doc-section=product-navigation]')
          const last = nav.locator(CHIP).last()
          await nav.evaluate(el => el.scrollIntoView({ block: 'start' }))
          const fit = () => last.evaluate(el => {
            const box = el.getBoundingClientRect()
            const scroller = el.parentElement.getBoundingClientRect()
            return box.left >= scroller.left - 1 && box.right <= scroller.right + 1
          })
          if (!await fit() && layout === 'showcase') {
            // the tabs have no arrow: focusing the last one brings it into view, and the row fades out until then
            await last.focus()
            await expect.poll(fit).toBe(true)
          } else if (!await fit()) {
            const next = nav.getByRole('button', { name: 'Next', exact: true })
            await expect(next).toBeVisible({ timeout: 1000 })
            await next.focus()
            for (let press = 0; press < 8 && !await fit(); press += 1) await page.keyboard.press('Enter')
            await expect.poll(fit).toBe(true)
          }
          await last.focus()
          await expect(last).toBeFocused()
          const hitTargets = await last.evaluate(el => {
            const bounds = el.getBoundingClientRect()
            const close = el.closest('[role=dialog]').querySelector('[data-slot=dialog-close-button]')
            const button = close.getBoundingClientRect()
            return [
              el.contains(document.elementFromPoint(bounds.right - 2, bounds.top + bounds.height / 2)),
              close.contains(document.elementFromPoint(button.left + button.width / 2, button.top + button.height / 2))
            ]
          })
          expect(hitTargets).toEqual([true, true])
        } finally {
          await close(scene)
        }
      })
    }
  }
}

for (const theme of ['defaults', 'grill']) {
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    test(`V04: card shows shortcuts for groups below the first frame and recalculates on resize · ${theme} ${width}`, async ({ browser }) => {
      const scene = await open(browser, theme, { width, height, layout: 'card', state: 'two-groups' })
      const { page } = scene
      try {
        await openWindow(scene)
        const nav = page.getByRole('navigation', { name: 'Product options' })
        const geometry = () => page.locator('[data-doc-section=product-options]').evaluate(options => {
          let port = options.parentElement
          while (!['auto', 'scroll'].includes(getComputedStyle(port).overflowY)) port = port.parentElement
          return {
            groupTop: options.getBoundingClientRect().top - options.parentElement.getBoundingClientRect().top,
            cutoff: options.getBoundingClientRect().bottom + port.scrollTop -
              port.querySelector('[data-doc-section=product-actions]').getBoundingClientRect().top
          }
        })
        const initial = await geometry()
        expect(initial.cutoff).toBeGreaterThan(1)
        await expect(nav.getByRole('tab')).toHaveCount(3)
        await page.setViewportSize({ width, height: 2000 })
        await expect.poll(async () => (await geometry()).cutoff).toBeLessThanOrEqual(1)
        await expect(nav).toBeHidden()
        // hidden, the bar leaves no blank band: the groups rise into its place
        expect((await geometry()).groupTop).toBeLessThan(initial.groupTop - 1)
        await page.setViewportSize({ width, height })
        await expect(nav.getByRole('tab')).toHaveCount(3)
      } finally {
        await close(scene)
      }
    })

    test(`V04: card keeps shortcuts hidden when the option fits · ${theme} ${width}`, async ({ browser }) => {
      const scene = await open(browser, theme, { width, height, layout: 'card', state: 'short-options' })
      try {
        await openWindow(scene)
        await expect(scene.page.locator('#id_11')).toBeInViewport({ ratio: 1 })
        await expect(scene.page.getByRole('navigation', { name: 'Product options' })).toBeHidden()
      } finally {
        await close(scene)
      }
    })
  }
}

// The pinned bar is set apart from the content that goes under it, and only then (the theme's item divider
// on its top edge and the modal's shadow cast up), on a phone's sheet and with the body scrolled or not.
for (const width of [360, 382, 390, 412]) {
  test(`S01: the sheet's pinned bar is set apart while content is under it · ${width}`, async ({ browser }) => {
    const scene = await open(browser, 'defaults', { width, height: 560, layout: 'sheet' })
    try {
      await openWindow(scene)
      const { page } = scene
      const bar = () => page.evaluate(() => {
        const popup = document.querySelector('[data-doc-section=product-customization-dialog]')
        const scroller = [...popup.children].find((el) => getComputedStyle(el).overflowY === 'auto')
        const actions = popup.querySelector('[data-doc-section=product-actions]')
        const style = getComputedStyle(actions)
        return { more: scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight, overlaid: actions.hasAttribute('data-overlaid'), line: style.borderTopWidth, shadow: style.boxShadow }
      })
      const scrollTo = (where) => page.evaluate((to) => {
        const popup = document.querySelector('[data-doc-section=product-customization-dialog]')
        const scroller = [...popup.children].find((el) => getComputedStyle(el).overflowY === 'auto')
        scroller.scrollTop = to === 'end' ? scroller.scrollHeight : to
        return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      }, where)
      for (const where of [0, 120]) {
        await scrollTo(where)
        const under = await bar()
        expect(under.more, `${where}: more content below the bar`).toBeGreaterThan(0)
        expect(under.overlaid, `${where}: the bar is marked`).toBe(true)
        expect(under.line, `${where}: the divider`).not.toBe('0px')
        expect(under.shadow, `${where}: the shadow`).not.toBe('none')
      }
      await scrollTo('end')
      const end = await bar()
      expect(end.more, 'the end of the scroll').toBeLessThanOrEqual(0.5)
      expect(end.overlaid, 'nothing under the bar at the end').toBe(false)
      expect(end.shadow, 'no shadow at the end').toBe('none')
    } finally {
      await close(scene)
    }
  })
}

// every state of the footer action keeps the quantity and the action in ONE row, with the bar's
// gutter at each side and nothing wider than the bar. No address (the address list's own button, which sat
// under the quantity and flush to the sheet's edge), closed, closed with a schedule, sold out, a guest and the
// add button all share the composition.
const BAR_STATES = [['choosing', true], ['closed', true], ['schedule', true], ['no-address', true], ['sold-out', false], ['guest', true]]
for (const width of [360, 382, 390, 412, 1440]) {
  for (const [state, quantity] of BAR_STATES) {
    test(`A01: the footer action of ${state} shares the quantity's row · ${width}`, async ({ browser }) => {
      const scene = await open(browser, 'defaults', { width, height: 760, layout: 'sheet', state })
      try {
        await openWindow(scene)
        const { page } = scene
        const geometry = await page.evaluate(() => {
          const bar = document.querySelector('[data-doc-section=product-actions]')
          const box = (el) => { const { left, right, top, bottom } = el.getBoundingClientRect(); return { left, right, top, bottom, middle: (top + bottom) / 2 } }
          const stepper = bar.querySelector('.quantity-control')
          const action = [...bar.querySelectorAll('button')].filter((b) => !b.closest('.quantity-control')).pop()
          const style = getComputedStyle(bar)
          return { bar: box(bar), gutter: [parseFloat(style.paddingLeft), parseFloat(style.paddingRight)], stepper: stepper && box(stepper), action: action && box(action) }
        })
        const { bar, gutter, stepper, action } = geometry
        expect(action, 'the footer has its action').toBeTruthy()
        expect(action.left, `the action starts inside the gutter (${JSON.stringify(geometry)})`).toBeGreaterThanOrEqual(bar.left + gutter[0] - 0.5)
        expect(action.right, 'the action ends inside the gutter').toBeLessThanOrEqual(bar.right - gutter[1] + 0.5)
        expect(bar.right - gutter[1] - action.right, 'the action reaches the gutter').toBeLessThanOrEqual(1)
        if (quantity) {
          expect(stepper, 'the quantity').toBeTruthy()
          expect(Math.abs(action.middle - stepper.middle), `one row: ${JSON.stringify(geometry)}`).toBeLessThanOrEqual(2)
          expect(action.left, 'the action is beside the quantity').toBeGreaterThanOrEqual(stepper.right)
        } else {
          expect(action.left - (bar.left + gutter[0]), 'alone, it fills the row').toBeLessThanOrEqual(1)
        }
        await noOverflow(page, `${state} footer`)
      } finally {
        await close(scene)
      }
    })
  }
}
