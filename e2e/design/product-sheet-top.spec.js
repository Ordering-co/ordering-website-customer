import { expect, test } from '@playwright/test'
import { buildProductModalFixture, openWindow } from './product-modal-test-utils.js'

// the product's phone sheet reaches the image to its top edge (no blank strip with only the grab
// handle above it), the handle and the actions float over the photo, and the sheet opens higher than a plain one.
// Set PRODUCT_SHEET_SHOTS to a folder outside the repo to also save a screenshot per case.
const SHOTS = process.env.PRODUCT_SHEET_SHOTS
let open
test.beforeAll(async () => {
  test.setTimeout(180000)
  open = await buildProductModalFixture()
})

const SHEET = '[data-slot=sheet-content]'
const measure = (page) => page.evaluate((sheetSel) => {
  const sheet = document.querySelector(sheetSel)
  const top = sheet.getBoundingClientRect().top
  const box = (el) => el && el.getBoundingClientRect()
  // the hit lands on the element (or a descendant), at its centre and 21px each way (the 44px touch slot)
  const hits = (el) => {
    const b = box(el)
    const cx = b.left + b.width / 2
    const cy = b.top + b.height / 2
    return [[0, 0], [21, 0], [-21, 0], [0, 21], [0, -21]].every(([dx, dy]) => el.contains(document.elementFromPoint(cx + dx, cy + dy)))
  }
  const probe = document.createElement('div')
  probe.style.paddingTop = 'var(--ot-space-xxxl, 48px)'
  document.body.append(probe)
  const plainInset = parseFloat(getComputedStyle(probe).paddingTop)
  probe.remove()
  const handle = sheet.querySelector('[data-slot=sheet-handle]')
  const image = document.querySelector('[data-doc-section=product-image]')
  const name = document.querySelector('#product-modal-name')
  const close = sheet.querySelector('[data-slot=dialog-close-button]')
  const controls = [close, ...(image ? [...image.querySelectorAll('button')].filter((el) => getComputedStyle(el).visibility === 'visible') : [])]
  return {
    top,
    plainInset,
    imageGap: image ? box(image).top - top : null,
    handleHit: handle.contains(document.elementFromPoint(box(sheet).left + box(sheet).width / 2, top + 4)),
    nameGap: box(name).top - top,
    controls: controls.map((el) => ({ label: el.getAttribute('aria-label'), hits: hits(el) })),
    zone: parseFloat(getComputedStyle(handle, '::after').minHeight)
  }
}, SHEET)

for (const width of [360, 382, 390, 412]) {
  test(`${width}px: the photo starts at the sheet's top edge, over which the handle and the actions float`, async ({ browser }) => {
    const scene = await open(browser, 'defaults', { width, height: 800, layout: 'card', state: 'choosing', hasTouch: true, isMobile: true })
    await openWindow(scene)
    await scene.page.waitForTimeout(400)
    const m = await measure(scene.page)
    if (SHOTS) await scene.page.screenshot({ path: `${SHOTS}/spec-photo-${width}.png` })
    expect(m.imageGap, 'no blank strip between the sheet and the photo').toBeLessThanOrEqual(0.5)
    expect(m.top, 'the sheet opens higher than a plain bottom sheet').toBeLessThan(m.plainInset)
    expect(m.handleHit, 'the handle is over the photo and takes its own press').toBe(true)
    expect(m.controls.length, 'close, favorite and share').toBeGreaterThanOrEqual(3)
    for (const control of m.controls) expect(control.hits, `${control.label}: reachable on its 44px slot`).toBe(true)
    await scene.ctx.close()
  })
}

test('a product with no photo keeps its title below the handle, with the controls clear of it', async ({ browser }) => {
  const scene = await open(browser, 'defaults', { width: 390, height: 800, layout: 'card', state: 'no-image', hasTouch: true, isMobile: true })
  await openWindow(scene)
  await scene.page.waitForTimeout(400)
  const m = await measure(scene.page)
  if (SHOTS) await scene.page.screenshot({ path: `${SHOTS}/spec-no-photo-390.png` })
  expect(m.nameGap, 'the title starts below the handle\'s grab zone').toBeGreaterThanOrEqual(m.zone)
  for (const control of m.controls) expect(control.hits, `${control.label}: reachable`).toBe(true)
  await scene.ctx.close()
})

test('scrolled, the photo keeps reaching the top while it fills the band; past it, the band is clipped: nothing under the handle or the close takes the press', async ({ browser }) => {
  const scene = await open(browser, 'defaults', { width: 390, height: 800, layout: 'card', state: 'many', hasTouch: true, isMobile: true })
  await openWindow(scene)
  const probe = (to) => scene.page.evaluate(async (to) => {
    const sheet = document.querySelector('[data-slot=sheet-content]')
    const scroller = [...sheet.querySelectorAll('*')].find((el) => /auto/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight)
    const photo = scroller.querySelector('[data-band-free]')
    scroller.scrollTop = to === 'past-photo' ? photo.offsetHeight + 40 : to
    scroller.dispatchEvent(new Event('scroll'))
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const pop = sheet.getBoundingClientRect()
    const zone = parseFloat(getComputedStyle(scroller).scrollPaddingTop)
    const inBand = []
    const offPhoto = []
    for (let y = pop.top + 1; y < pop.top + zone - 1; y += 6) {
      for (let x = pop.left + 4; x < pop.right - 4; x += 12) {
        const hit = document.elementFromPoint(x, y)
        if (hit && scroller.contains(hit) && hit !== scroller) {
          inBand.push([x, y])
          if (!photo.contains(hit)) offPhoto.push([x, y])
        }
      }
    }
    return { clip: getComputedStyle(scroller).clipPath, zone, inBand, offPhoto }
  }, to)
  const onPhoto = await probe(40)
  expect(onPhoto.clip).toBe('none')
  expect(onPhoto.inBand.length).toBeGreaterThan(0)
  expect(onPhoto.offPhoto).toEqual([])
  const past = await probe('past-photo')
  expect(past.clip).not.toBe('none')
  expect(past.zone).toBeGreaterThanOrEqual(44)
  expect(past.inBand).toEqual([])
  await scene.ctx.close()
})
