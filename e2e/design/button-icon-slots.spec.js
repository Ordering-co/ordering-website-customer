import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { createServer } from 'vite'

// implementation notes (PZ-1c): the base Button's icon slots in a real Chromium, on the preview's
// ButtonVariantsSection: `socialIcon` (the social login's brand icon, of
// `components.auth_form.base.social_icon_size`, the spinner in its slot while it sends), and
// `iconEnd` (the Continue arrow at the end edge, the button's padding from it, left to right and
// right to left).
//
// The oracle is never a literal: each group of the section writes `data-expect`, what the helpers
// (`componentVars`) answer for the theme that group reads, and a probe turns it into what the browser
// computes.
//
// It starts its own Vite dev server on 127.0.0.1:3127 (strictPort: it fails if the port is taken).

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const PORT = 3127
const ORIGIN = process.env.DS_REVIEW_ORIGIN || `http://127.0.0.1:${PORT}`
const THEMES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]
const NAMES = ['apple', 'google', 'facebook', 'sms']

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
  page.on('console', (message) => message.type() === 'error' && !/Failed to load resource/.test(message.text()) && errors.push(`console: ${message.text()}`))
  await page.goto(`${ORIGIN}/design-system-preview.html?theme=${themeId}`)
  await page.locator('[data-testid=bv-social]').waitFor()
  await page.locator('[data-theme-id]').waitFor()
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  return { page, ctx, errors }
}
const close = async ({ ctx, errors }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  await ctx.close()
}

// What the browser computes for the values a group expects
const want = (page, group) => page.evaluate((where) => {
  const { social, end } = JSON.parse(document.querySelector(`[data-testid="${where}"]`).getAttribute('data-expect'))
  const px = (prop, value) => {
    const probe = document.createElement('div')
    probe.style.setProperty(prop, value)
    document.body.append(probe)
    const resolved = parseFloat(getComputedStyle(probe).getPropertyValue(prop))
    probe.remove()
    return resolved
  }
  return {
    socialIcon: px('width', social['--ui-auth-form-social-icon-size']),
    socialGap: px('column-gap', social['--ui-button-icon-gap']),
    socialHeight: px('height', social['--ui-button-height']),
    socialWeight: social['--ui-button-text-weight'],
    endPadding: px('padding-left', end['--ui-button-padding-x']),
    endIcon: px('width', end['--ui-button-icon-size']),
    endGap: px('column-gap', end['--ui-button-icon-gap'])
  }
}, group)

// The box of a social button, its slot, its icon (or spinner) and its label
const social = (page, testid) => page.locator(`[data-testid="${testid}"]`).evaluate((el) => {
  const rect = (node) => node && node.getBoundingClientRect()
  const style = getComputedStyle(el)
  const own = el.querySelector('[data-slot=button-social-icon]')
  // (the piece must have its own slot)
  const slot = own || el.querySelector('span')
  const svg = slot.querySelector('svg')
  const spinner = slot.querySelector('[data-slot=button-spinner]') || (svg ? null : slot.firstElementChild)
  const label = [...el.querySelectorAll('span')].find((node) => node.textContent && !node.contains(slot) && !slot.contains(node) && node.children.length === 0)
  const labelStyle = getComputedStyle(label)
  return {
    own: !!own,
    box: { height: style.height, width: rect(el).width, radius: style.borderTopLeftRadius, border: `${style.borderTopStyle} ${style.borderTopWidth} ${style.borderTopColor}`, background: style.backgroundColor, color: style.color },
    slot: { width: rect(slot).width, height: rect(slot).height },
    svg: svg ? { width: rect(svg).width, height: rect(svg).height } : null,
    spinner: !!spinner,
    gap: label ? rect(label).left - rect(slot).right : null,
    label: { size: labelStyle.fontSize, weight: labelStyle.fontWeight, family: labelStyle.fontFamily, visible: labelStyle.opacity !== '0' }
  }
})

const end = (page, testid) => page.locator(`[data-testid="${testid}"]`).evaluate((el) => {
  const box = el.getBoundingClientRect()
  const svg = el.querySelector('[data-slot=button-icon-end] svg').getBoundingClientRect()
  // (the label must be the piece's own, which ends in …)
  const words = el.querySelector('.ui\\:truncate')
  const text = words.getBoundingClientRect()
  return {
    toEnd: box.right - svg.right,
    toStart: svg.left - box.left,
    svg: svg.width,
    middle: (svg.top + svg.bottom) / 2 - (box.top + box.bottom) / 2,
    labelCenter: (text.left + text.right) / 2 - (box.left + box.right) / 2,
    // the room between the label and the arrow (left to right / right to left)
    clearLtr: svg.left - text.right,
    clearRtl: text.left - svg.right,
    truncated: words.scrollWidth > words.clientWidth
  }
})

const checkSocial = async (page, group, label) => {
  const theme = await want(page, group)
  for (const name of NAMES) {
    const piece = await social(page, `${group}-piece-${name}`)
    const what = `${label} ${group} ${name}`
    // the theme's
    expect(piece.own, `${what}: the piece has its social slot`).toBe(true)
    expect(piece.slot, `${what}: the slot is social_icon_size`).toEqual({ width: theme.socialIcon, height: theme.socialIcon })
    if (name !== 'google') expect(piece.svg, `${what}: the icon is social_icon_size`).toEqual({ width: theme.socialIcon, height: theme.socialIcon })
    expect(parseFloat(piece.box.height), `${what}: the slot's height`).toBe(theme.socialHeight)
    expect(Math.abs(piece.gap - theme.socialGap), `${what}: the button's icon_gap between the icon and the label (${piece.gap})`).toBeLessThanOrEqual(1)
    expect(piece.label.weight, `${what}: the button's text weight`).toBe(theme.socialWeight)
    expect(piece.label.visible, `${what}: the label stays`).toBe(true)
  }
  const sending = await social(page, `${group}-piece-google`)
  expect(sending.spinner, `${label} ${group}: the sending button shows the spinner in the slot`).toBe(true)
  expect(sending.svg, `${label} ${group}: and not the icon`).toBe(null)
  return theme
}

const checkEnd = async (page, group, rtl, label) => {
  const theme = await want(page, group)
  const piece = await end(page, `${group}-piece`)
  const what = `${label} ${group}`
  expect(Math.abs((rtl ? piece.toStart : piece.toEnd) - theme.endPadding), `${what}: the arrow is the padding from the end edge (${rtl ? piece.toStart : piece.toEnd})`).toBeLessThanOrEqual(1)
  expect(piece.svg, `${what}: the arrow is the button's icon size`).toBe(theme.endIcon)
  expect(Math.abs(piece.middle), `${what}: centered in the height`).toBeLessThanOrEqual(1)
  expect(Math.abs(piece.labelCenter), `${what}: the label is centered (${piece.labelCenter})`).toBeLessThanOrEqual(1)
  const long = await end(page, `${group}-long`)
  expect(long.truncated, `${what}: a long label ends in …`).toBe(true)
  expect(rtl ? long.clearRtl : long.clearLtr, `${what}: and never runs under the arrow`).toBeGreaterThanOrEqual(theme.endGap - 1)
}

for (const themeId of THEMES) {
  for (const width of WIDTHS) {
    test.describe(`${themeId} at ${width}px`, () => {
      test('socialIcon: the theme\'s social icon size, the spinner in the slot', async ({ browser }) => {
        const scene = await open(browser, themeId, width)
        await checkSocial(scene.page, 'bv-social', themeId)
        const big = await checkSocial(scene.page, 'bv-social-big', themeId)
        expect(big.socialIcon, 'the fixture with its own size tells a piece that ignores the key apart').toBe(31)
        await close(scene)
      })

      test('iconEnd: the arrow at the end edge, left to right and right to left', async ({ browser }) => {
        const scene = await open(browser, themeId, width)
        await checkEnd(scene.page, 'bv-end', false, themeId)
        await checkEnd(scene.page, 'bv-end-rtl', true, themeId)
        const overflow = await scene.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(overflow, 'no horizontal overflow').toBeLessThanOrEqual(0)
        await close(scene)
      })

      test('in a portal both slots read the theme there', async ({ browser }) => {
        const scene = await open(browser, themeId, width)
        const { page } = scene
        await page.getByTestId('bv-portal-layer-open').click()
        const theme = await want(page, 'bv-portal')
        const one = await page.locator('[data-testid=bv-portal-social]').evaluate((el) => ({ portal: el.closest('[data-base-ui-portal]').parentElement === document.body, size: el.querySelector('[data-slot=button-social-icon] svg').getBoundingClientRect().width }))
        expect(one).toEqual({ portal: true, size: theme.socialIcon })
        const arrow = await end(page, 'bv-portal-end')
        expect(Math.abs(arrow.toEnd - theme.endPadding)).toBeLessThanOrEqual(1)
        await close(scene)
      })

      test('the keyboard reaches both slots with a visible ring, and a coarse pointer gets 44px', async ({ browser }) => {
        const scene = await open(browser, themeId, width)
        const { page } = scene
        for (const [before, target] of [['bv-social-piece-apple', 'bv-social-piece-google'], ['bv-end-long', 'bv-end-back']]) {
          await page.locator(`[data-testid="${before}"]`).focus()
          await page.keyboard.press('Tab')
          const focused = await page.evaluate(() => ({ testid: document.activeElement.getAttribute('data-testid'), visible: document.activeElement.matches(':focus-visible'), style: getComputedStyle(document.activeElement).outlineStyle }))
          expect(focused, `Tab reaches ${target}, the sending one too`).toEqual({ testid: target, visible: true, style: 'solid' })
        }
        await close(scene)
        const touch = await open(browser, themeId, width < 576 ? width : 1024, { hasTouch: true, isMobile: true })
        for (const testid of ['bv-social-piece-apple', 'bv-end-piece']) {
          const after = await touch.page.locator(`[data-testid="${testid}"]`).evaluate((el) => { const a = getComputedStyle(el, '::after'); return [parseFloat(a.width), parseFloat(a.height)] })
          expect(after.every((side) => side >= 44), `${testid}: a 44px target (${after})`).toBe(true)
        }
        await close(touch)
      })
    })
  }
}

test('with reduced motion the spinner in the slot stays still; without it, it turns', async ({ browser }) => {
  const spins = (page) => page.locator('[data-testid=bv-social-piece-google] [data-slot=button-spinner]').evaluate((el) => el.getAnimations().length)
  const still = await open(browser, 'cafe', 1440, { reducedMotion: 'reduce' })
  expect(await spins(still.page)).toBe(0)
  await close(still)
  const moving = await open(browser, 'cafe', 1440, { reducedMotion: 'no-preference' })
  expect(await spins(moving.page)).toBeGreaterThan(0)
  await close(moving)
})

test('the slots follow the theme switched without a reload', async ({ browser }) => {
  const scene = await open(browser, 'defaults', 1440)
  const { page } = scene
  const before = await end(page, 'bv-end-piece')
  for (const next of ['grill', 'cafe', 'defaults']) {
    await page.locator(`[data-testid="theme-${next}"]`).click()
    await expect(page.locator('[data-theme-id]')).toHaveAttribute('data-theme-id', next)
    await checkSocial(page, 'bv-social', `after switching to ${next}`)
    await checkEnd(page, 'bv-end', false, `after switching to ${next}`)
    if (next === 'cafe') expect((await end(page, 'bv-end-piece')).toEnd, 'cafe pads its buttons differently').not.toBe(before.toEnd)
  }
  await close(scene)
})
