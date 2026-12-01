import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { createServer } from 'vite'

// implementation notes (PZ-1b): the base Button's two opt-in variants in a real Chromium, on the preview's
// ButtonVariantsSection (design-system-preview.html): `favorite` (+ `bleed`), and `fullWidth` +
// `align='start'`. jsdom cannot say what the cascade paints.
//
// The oracle is never a literal: the section writes on each group `data-expect` = what the helpers
// (`componentVars`, `themeFocusRing`) answer for the theme THAT group really reads (the page's, a
// `ComponentScope` group's, a portal's, the one the selector switched to), and a probe element in the
// page turns each value into what the browser computes for it.
//
// It starts its own Vite dev server on 127.0.0.1:3124 (strictPort: it fails if the port is taken, it
// never reuses someone else's server) and closes it when the file ends.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const PORT = 3124
const ORIGIN = process.env.DS_REVIEW_ORIGIN || `http://127.0.0.1:${PORT}`
const THEMES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]

// (Vite's dev server sets NODE_ENV to development in this process; the next spec file in the worker
// that bundles a fixture for production, pieces-pz1, would then get the dev JSX runtime and fail)
const NODE_ENV = process.env.NODE_ENV
let server
test.beforeAll(async () => {
  if (process.env.DS_REVIEW_ORIGIN) return
  test.setTimeout(180000)
  server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, open: false } })
  await server.listen()
})
test.afterAll(async () => {
  await server?.close()
  if (NODE_ENV === undefined) delete process.env.NODE_ENV
  else process.env.NODE_ENV = NODE_ENV
})

const open = async (browser, themeId, width, { reducedMotion = 'reduce', ...context } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion, serviceWorkers: 'block', ...context })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error}`))
  // (a font or an image the offline sandbox cannot fetch is not the page's error)
  page.on('console', (message) => message.type() === 'error' && !/Failed to load resource/.test(message.text()) && errors.push(`console: ${message.text()}`))
  await page.goto(`${ORIGIN}/design-system-preview.html?theme=${themeId}`)
  await page.locator('[data-testid=button-variants]').waitFor()
  await page.locator('[data-theme-id]').waitFor()
  // (a font that arrives late moves the page under the pointer)
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  return { page, ctx, errors }
}
const close = async ({ ctx, errors }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  await ctx.close()
}

const id = (testid) => `[data-testid="${testid}"]`
const away = (page) => page.mouse.move(0, 0)

// What the browser computes for a value of the theme (a length, a color, a shadow): the value on a probe.
const OF = (page, group) => page.evaluate(([where]) => {
  const expectation = JSON.parse(document.querySelector(`[data-testid="${where}"]`).getAttribute('data-expect'))
  const computed = (prop, value) => {
    const probe = document.createElement('div')
    probe.style.setProperty(prop, value)
    document.body.append(probe)
    const resolved = getComputedStyle(probe).getPropertyValue(prop)
    probe.remove()
    return resolved
  }
  const px = (prop, value) => parseFloat(computed(prop, value))
  const { favorite, button, text, ring } = expectation
  const height = px('height', button['--ui-button-height'])
  const icon = px('width', favorite['--ui-favorite-icon-size'])
  const buttonBackground = computed('background-color', button['--ui-button-background'])
  const favoriteBackground = computed('background-color', favorite['--ui-favorite-background'])
  const painted = favoriteBackground !== computed('background-color', 'transparent')
  return {
    color: computed('color', favorite['--ui-favorite-color']),
    buttonColor: computed('color', button['--ui-button-color']),
    icon,
    shadow: computed('box-shadow', favorite['--ui-favorite-shadow']),
    painted,
    background: painted ? favoriteBackground : buttonBackground,
    hoverBackground: painted ? favoriteBackground : computed('background-color', button['--ui-button-hover-background'] ?? button['--ui-button-pressed-background'] ?? button['--ui-button-background']),
    height,
    textHeight: px('height', text['--ui-button-height']),
    radius: computed('border-top-left-radius', button['--ui-button-radius']),
    // half of what the box has beyond the icon, above and below
    bleed: height > icon ? -(height - icon) / 2 : 0,
    padding: px('padding-left', text['--ui-button-padding-x']),
    iconGap: px('column-gap', text['--ui-button-icon-gap']),
    textIcon: px('width', text['--ui-button-icon-size']),
    ring: { width: computed('outline-width', ring.width), color: computed('outline-color', ring.color), offset: computed('outline-offset', ring.offset) }
  }
}, [group])

// The box and the heart of a control as the browser computes them.
const BOX = ['box-shadow', 'background-color', 'height', 'width', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right', 'border-top-left-radius', 'position', 'z-index', 'display', 'flex-shrink']
const look = (page, testid) => page.locator(id(testid)).evaluate((el, names) => {
  const style = getComputedStyle(el)
  const svg = getComputedStyle(el.querySelector('svg'))
  return {
    box: Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)])),
    border: { style: style.borderTopStyle, width: style.borderTopWidth, color: style.borderTopColor },
    heart: { color: svg.color, width: svg.width, height: svg.height }
  }
}, BOX)

// does a border draw anything (a style, a width, a color that is not transparent)?
const painted = ({ style, width, color }) => style !== 'none' && width !== '0px' && !/, 0\)$/.test(color) && color !== 'transparent'

const states = async (page, testid) => {
  const found = {}
  await away(page)
  found.rest = await look(page, testid)
  await page.locator(id(testid)).hover()
  found.hover = await look(page, testid)
  await page.mouse.down()
  found.active = await look(page, testid)
  await page.mouse.up()
  await away(page)
  return found
}

// `favorite` against the theme, in a group of the section
const checkFavorite = async (page, group, label) => {
  const want = await OF(page, group)
  const piece = await states(page, `${group}-piece`)
  for (const state of ['rest', 'hover', 'active']) {
    expect(painted(piece[state].border), `${label} ${group}: the base button draws no border (${state})`).toBe(false)
  }
  // and the theme's, read through helpers (the same in every state: the heart, the shadow)
  for (const state of ['rest', 'hover', 'active']) {
    expect(piece[state].heart.color, `${label} ${group}: the heart is favorite.color (${state})`).toBe(want.color)
    expect(parseFloat(piece[state].heart.width), `${label} ${group}: the heart's width (${state})`).toBe(want.icon)
    expect(parseFloat(piece[state].heart.height), `${label} ${group}: the heart's height (${state})`).toBe(want.icon)
    expect(piece[state].box['box-shadow'], `${label} ${group}: favorite.shadow (${state})`).toBe(want.shadow)
    expect(parseFloat(piece[state].box.height), `${label} ${group}: the box is the button's height (${state})`).toBe(want.height)
  }
  expect(piece.rest.box['background-color'], `${label} ${group}: the background at rest`).toBe(want.background)
  expect(piece.hover.box['background-color'], `${label} ${group}: the background on hover`).toBe(want.hoverBackground)
  expect(piece.rest.box['border-top-left-radius'], `${label} ${group}: the box is rounded as the icon button is`).toBe(want.radius)
  expect(piece.rest.box['z-index'], `${label} ${group}: over a card's link`).toBe('1')
  expect(piece.rest.box.position).toBe('relative')
  // never sideways, and not bleeding without being asked
  expect([piece.rest.box['margin-left'], piece.rest.box['margin-right'], piece.rest.box['margin-top'], piece.rest.box['margin-bottom']]).toEqual(['0px', '0px', '0px', '0px'])

  // disabled: the resting look, the favorite's shadow, no hover
  await page.locator(id(`${group}-piece-disabled`)).hover({ force: true })
  const disabledPiece = await look(page, `${group}-piece-disabled`)
  await away(page)
  expect(disabledPiece.box['box-shadow'], `${label} ${group}: disabled keeps favorite.shadow`).toBe(want.shadow)
  expect(disabledPiece.heart.color).toBe(want.color)
  expect(parseFloat(disabledPiece.box.height), `${label} ${group}: disabled keeps the box`).toBe(want.height)

  // the pressed one has the same look
  const on = await look(page, `${group}-piece-on`)
  expect(on.heart.color).toBe(want.color)
  expect(on.box['box-shadow']).toBe(want.shadow)

  // bleed: half of the room around the heart above and below, so the row keeps the height of the bare heart
  const bleed = await page.evaluate(([piece]) => {
    const read = (testid) => {
      const el = document.querySelector(`[data-testid="${testid}"]`)
      const style = getComputedStyle(el)
      return { top: style.marginTop, bottom: style.marginBottom, left: style.marginLeft, right: style.marginRight, row: el.parentElement.getBoundingClientRect().height }
    }
    return { piece: read(piece) }
  }, [`${group}-piece-bleed`])
  expect(parseFloat(bleed.piece.top), `${label} ${group}: bleed above is (height - icon) / 2`).toBeCloseTo(want.bleed, 1)
  expect(parseFloat(bleed.piece.bottom), `${label} ${group}: bleed below`).toBeCloseTo(want.bleed, 1)
  expect([bleed.piece.left, bleed.piece.right], 'never sideways').toEqual(['0px', '0px'])
  return want
}

// `fullWidth` + `align='start'` against the container and the theme
const geometry = (page, group) => page.evaluate(([where]) => {
  const rect = (el) => el.getBoundingClientRect()
  const read = (testid) => {
    const el = document.querySelector(`[data-testid="${testid}"]`)
    const box = rect(el)
    const svg = rect(el.querySelector('svg'))
    const words = el.querySelector('.ui\\:truncate') || el.querySelector('span')
    const text = rect(words)
    const style = getComputedStyle(el)
    const wordStyle = getComputedStyle(words)
    return {
      width: box.width,
      height: box.height,
      iconStart: svg.left - box.left,
      iconEnd: box.right - svg.right,
      iconWidth: svg.width,
      textStart: text.left - box.left,
      textEnd: box.right - text.right,
      padding: parseFloat(style.paddingInlineStart),
      textAlign: style.textAlign,
      ellipsis: wordStyle.textOverflow,
      hidden: wordStyle.overflowX,
      truncated: words.scrollWidth > words.clientWidth
    }
  }
  const container = rect(document.querySelector(`[data-testid="${where}-container"]`))
  return {
    container: { left: container.left, right: container.right, width: container.width },
    piece: read(`${where}-piece`),
    short: read(`${where}-short`),
    center: read(`${where}-center`),
    page: { scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }
  }
}, [group])

const checkWide = async (page, group, rtl) => {
  const want = await OF(page, group)
  const shape = await geometry(page, group)
  const { piece, short, center } = shape
  for (const [name, one] of [['the long label', piece], ['the short label', short], ['the centered one', center]]) {
    expect(Math.abs(one.width - shape.container.width), `${group}: ${name} is as wide as its container`).toBeLessThanOrEqual(0.5)
  }
  const start = (one) => (rtl ? one.iconEnd : one.iconStart)
  const textStart = (one) => (rtl ? one.textEnd : one.textStart)
  // the icon sits at the start (left, right in RTL) by the button's own padding
  expect(Math.abs(start(piece) - want.padding), `${group}: the icon is at the start, by the padding of the theme`).toBeLessThanOrEqual(1)
  expect(Math.abs(start(short) - want.padding), `${group}: a short label does not centre`).toBeLessThanOrEqual(1)
  expect(Math.abs(textStart(short) - (want.padding + want.textIcon + want.iconGap)), `${group}: the label follows the icon by the theme's gap`).toBeLessThanOrEqual(1)
  // the default is the centre: a control for it to differ from
  expect(start(center), `${group}: the default stays centered`).toBeGreaterThan(want.padding + 8)
  expect(piece.textAlign).toBe('start')
  expect(piece.iconWidth, `${group}: the icon does not shrink`).toBe(want.textIcon)
  // a long label ends in …, inside the button
  expect(piece.truncated, `${group}: the long label is cut`).toBe(true)
  expect(piece.ellipsis).toBe('ellipsis')
  expect(piece.hidden).toBe('hidden')
  expect(textStart(piece) + 0, `${group}: its text starts after the icon`).toBeGreaterThan(start(piece))
  expect(Math.abs((rtl ? piece.textStart : piece.textEnd) - want.padding), `${group}: the label ends at the padding`).toBeLessThanOrEqual(1)
  expect(shape.page.scroll, `${group}: the page does not widen`).toBeLessThanOrEqual(shape.page.client)
  // (as high as the theme says)
  expect(piece.height, `${group}: as high as the theme says`).toBe(want.textHeight)
}

for (const themeId of THEMES) {
  for (const width of WIDTHS) {
    test.describe(`${themeId} at ${width}px`, () => {
      test('favorite paints what the theme says, at rest, hovered, pressed and disabled', async ({ browser }) => {
        const scene = await open(browser, themeId, width)
        const want = await checkFavorite(scene.page, 'bv-fav', themeId)
        // the heart is not the button's own color: a class that does nothing would pass otherwise
        expect(want.color).not.toBe(want.buttonColor)
        await close(scene)
      })

      test('favorite with a favorite of its own (shadow, background, a bigger heart in a bigger box) paints it', async ({ browser }) => {
        const scene = await open(browser, themeId, width)
        const want = await checkFavorite(scene.page, 'bv-loud', `${themeId} loud`)
        expect(want.painted, 'it has a background').toBe(true)
        expect(want.shadow, 'it has a shadow').not.toBe('none')
        expect(want.icon).toBe(28)
        expect(want.bleed, 'its box is bigger than its heart').toBeLessThan(0)
        await close(scene)
      })

      test('favorite inside a group and in a portal reads the theme that is there', async ({ browser }) => {
        const scene = await open(browser, themeId, width)
        const { page } = scene
        await checkFavorite(page, 'bv-scope', `${themeId} scope`)
        await page.getByTestId('bv-portal-layer-open').click()
        expect(await page.locator(id('bv-portal-piece')).evaluate((el) => !el.closest('[data-testid=button-variants]') && el.closest('[data-base-ui-portal]').parentElement === document.body)).toBe(true)
        const want = await OF(page, 'bv-portal')
        const one = await look(page, 'bv-portal-piece')
        expect(one.heart.color).toBe(want.color)
        expect(parseFloat(one.heart.width)).toBe(want.icon)
        expect(one.box['box-shadow']).toBe(want.shadow)
        expect(parseFloat(one.box.height)).toBe(want.height)
        const wide = await page.locator(id('bv-portal-wide')).evaluate((el) => ({ start: el.querySelector('svg').getBoundingClientRect().left - el.getBoundingClientRect().left, justify: getComputedStyle(el).justifyContent }))
        expect(Math.abs(wide.start - want.padding)).toBeLessThanOrEqual(1)
        // the header scope gives the base button its own box: not the page's (the check has something to tell apart)
        const outer = await OF(page, 'bv-fav')
        // (below the phone cut the phone's override sets the same height in both)
        if (themeId !== 'defaults' && width >= 576) expect((await OF(page, 'bv-scope')).height, 'a group changes the box').not.toBe(outer.height)
        await close(scene)
      })

      test('fullWidth with align start: the container\'s width, the content at the start and the label ends in …', async ({ browser }) => {
        const scene = await open(browser, themeId, width)
        await checkWide(scene.page, 'bv-wide', false)
        await close(scene)
      })

      test('the same in a right-to-left container: the icon at the right', async ({ browser }) => {
        const scene = await open(browser, themeId, width)
        await checkWide(scene.page, 'bv-wide-rtl', true)
        await close(scene)
      })

      test('the favorite keeps a 44px target on a phone and with a coarse pointer, and only there', async ({ browser }) => {
        const reach = (page) => page.locator(id('bv-fav-piece')).evaluate((el) => {
          el.scrollIntoView({ block: 'center' })
          const box = el.getBoundingClientRect()
          const after = getComputedStyle(el, '::after')
          const x = box.left + box.width / 2
          const y = box.top + box.height / 2
          // 21px from the centre is outside a 40px box and inside a 44px target
          const hit = (dx, dy) => document.elementFromPoint(x + dx, y + dy) === el
          return { box: box.width, high: box.height, after: [parseFloat(after.width), parseFloat(after.height)], sides: [hit(21, 0), hit(-21, 0), hit(0, 21), hit(0, -21)], coarse: matchMedia('(pointer: coarse)').matches }
        })
        const phone = width < 576
        const answers = (found, what) => {
          expect(found.after.every((side) => side >= 44), `${what}: the target is ${found.after} (the box is ${found.box} x ${found.high})`).toBe(true)
          expect(found.sides, `${what}: the target answers outside the box`).toEqual([true, true, true, true])
        }
        // a mouse: the phone cut alone gives the target on a phone, and nothing on a wide screen
        const mouse = await open(browser, themeId, width)
        const found = await reach(mouse.page)
        expect(found.coarse).toBe(false)
        if (phone) {
          answers(found, 'a phone with a mouse')
        } else {
          // (the box itself, which a theme may make higher than 44 or not)
          expect(found.after, 'with a mouse the target is the box').toEqual([found.box, found.high])
        }
        await close(mouse)
        // a touch screen: on the phone, and on a tablet wider than the phone cut (the coarse pointer alone)
        const touch = await open(browser, themeId, phone ? width : 1024, { hasTouch: true, isMobile: true })
        const coarse = await reach(touch.page)
        expect(coarse.coarse).toBe(true)
        answers(coarse, phone ? 'a phone with touch' : 'a tablet')
        await close(touch)
      })

      test('the keyboard reaches both variants with the theme\'s focus ring', async ({ browser }) => {
        const scene = await open(browser, themeId, width)
        const { page } = scene
        const ringOf = () => page.evaluate(() => {
          const el = document.activeElement
          const style = getComputedStyle(el)
          return { testid: el.getAttribute('data-testid'), visible: el.matches(':focus-visible'), width: style.outlineWidth, style: style.outlineStyle, color: style.outlineColor, offset: style.outlineOffset }
        })
        const want = await OF(page, 'bv-fav')
        // from the control before, one Tab (the keyboard, so :focus-visible)
        for (const [before, target, key] of [['bv-fav-piece-on', 'bv-fav-piece', 'Shift+Tab'], ['bv-wide-short', 'bv-wide-piece', 'Shift+Tab']]) {
          await page.locator(id(before)).focus()
          await page.keyboard.press(key)
          const ring = await ringOf()
          expect(ring.testid, `Tab reaches ${target}`).toBe(target)
          expect(ring.visible, `${target} is :focus-visible by keyboard`).toBe(true)
          expect(ring.style).toBe('solid')
          expect({ width: ring.width, color: ring.color, offset: ring.offset }, `${target}: the ring is the theme's`).toEqual(want.ring)
        }
        await close(scene)
      })
    })
  }
}

test.describe('motion', () => {
  test('with reduced motion no variant transitions, even in a theme that animates; without it they follow the theme', async ({ browser }) => {
    const durations = (page, testid) => page.locator(id(testid)).evaluate((el) => getComputedStyle(el).transitionDuration.split(',').map((value) => parseFloat(value)))
    const moving = await open(browser, 'cafe', 1440, { reducedMotion: 'no-preference' })
    const theme = await moving.page.locator(id('bv-fav')).evaluate((el) => JSON.parse(el.getAttribute('data-expect')).button['--ui-button-motion-duration'])
    const seconds = parseFloat(theme) / 1000
    expect(seconds, 'the theme animates its buttons').toBeGreaterThan(0)
    for (const testid of ['bv-fav-piece', 'bv-wide-piece']) {
      expect((await durations(moving.page, testid)).every((value) => value === seconds), `${testid} transitions as the theme says`).toBe(true)
    }
    await close(moving)
    const still = await open(browser, 'cafe', 1440, { reducedMotion: 'reduce' })
    await still.page.getByTestId('bv-portal-layer-open').click()
    for (const testid of ['bv-fav-piece', 'bv-fav-piece-bleed', 'bv-wide-piece', 'bv-portal-piece']) {
      expect((await durations(still.page, testid)).every((value) => value === 0), `${testid} does not transition`).toBe(true)
    }
    await close(still)
  })
})

test.describe('the theme changes without a reload', () => {
  test('both variants follow the new theme: a group, a portal and the page', async ({ browser }) => {
    const scene = await open(browser, 'defaults', 1440)
    const { page } = scene
    const snapshot = async () => ({
      page: await look(page, 'bv-fav-piece'),
      scope: await look(page, 'bv-scope-piece'),
      wide: await page.locator(id('bv-wide-piece')).evaluate((el) => el.getBoundingClientRect().height)
    })
    const portalTrigger = page.getByTestId('bv-portal-layer-open')
    const portal = page.getByTestId('bv-portal-layer')
    const before = await snapshot()
    const first = await OF(page, 'bv-fav')
    expect(before.page.heart.color).toBe(first.color)
    for (const next of ['grill', 'cafe', 'defaults']) {
      await page.locator(id(`theme-${next}`)).click()
      await expect(page.locator('[data-theme-id]')).toHaveAttribute('data-theme-id', next)
      await portalTrigger.click()
      for (const group of ['bv-fav', 'bv-scope', 'bv-portal']) {
        const want = await OF(page, group)
        const one = await look(page, group === 'bv-fav' ? 'bv-fav-piece' : `${group}-piece`)
        expect(one.heart.color, `${next} ${group}: the heart`).toBe(want.color)
        expect(one.box['box-shadow'], `${next} ${group}: the shadow`).toBe(want.shadow)
        expect(parseFloat(one.box.height), `${next} ${group}: the box`).toBe(want.height)
        expect(parseFloat(one.heart.width), `${next} ${group}: the heart's size`).toBe(want.icon)
      }
      await portal.getByRole('button', { name: 'Close', exact: true }).click()
      await expect(portal).toHaveCount(0)
      await checkFavorite(page, 'bv-fav', `after switching to ${next}`)
      await checkWide(page, 'bv-wide', false)
      if (next === 'grill') {
        // it really changed (the heart is the grill's color, the box the grill's height)
        const grill = await snapshot()
        expect(grill.page.heart.color).not.toBe(before.page.heart.color)
        expect(grill.page.box.height).not.toBe(before.page.box.height)
        expect(grill.wide).not.toBe(before.wide)
      }
    }
    await close(scene)
  })
})
