import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { createServer } from 'vite'

// implementation notes, the sending state of a buying button (the base Button with
// `busy`: Add to cart, Place order) in a real Chromium, on the preview's
// SubmitStateSection (design-system-preview.html). jsdom cannot say what the
// cascade paints: the color it keeps, the row it lays out, the spinner that
// stops with reduced motion.
//
// It starts its own Vite dev server in the test process, on 127.0.0.1:3122
// (strictPort: it fails if the port is taken, it never reuses a server of
// someone else), and closes it when the file ends. The app on a store (add to
// cart against the API) is not covered: with DS_REVIEW=1 every write is
// answered in the page with a simulated error (preview/devReview.js), so
// page.route never sees the request to hold.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const PORT = 3122
const ORIGIN = `http://127.0.0.1:${PORT}`

let server
test.beforeAll(async () => {
  test.setTimeout(180000)
  server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, open: false } })
  await server.listen()
})
test.afterAll(async () => {
  await server?.close()
})

const open = async (browser, themeId, width, { reducedMotion = 'reduce' } = {}) => {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion, serviceWorkers: 'block' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
  await page.goto(`${ORIGIN}/design-system-preview.html?theme=${themeId}`)
  await page.locator('[data-testid=submit-state]').waitFor()
  await page.locator('[data-theme-id]').waitFor()
  // a web font that arrives while the boxes are measured moves them: wait until no font is loading for a few frames
  await page.waitForFunction(() => new Promise((resolve) => {
    let still = 0
    const frame = () => {
      still = document.fonts.status === 'loaded' ? still + 1 : 0
      if (still >= 5) resolve(true)
      else requestAnimationFrame(frame)
    }
    frame()
  }))
  return { page, context, errors }
}

const BUTTONS = ['add', 'place']

// implementation notes, the base Button's `busy`: the computed style of the button and of its spinner, and the
// geometry (height, gap, the spinner against the label), against the same button at rest, in every theme
// the preview has.
const STYLE = ['display', 'flexDirection', 'alignItems', 'justifyContent', 'boxSizing', 'backgroundColor', 'color',
  'borderTopLeftRadius', 'borderBottomRightRadius', 'height', 'paddingLeft', 'paddingRight', 'columnGap',
  'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textTransform', 'boxShadow', 'cursor', 'opacity']
const SPINNER_STYLE = ['display', 'width', 'height', 'boxSizing', 'borderTopWidth', 'borderRightWidth', 'borderTopStyle', 'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor', 'position', 'flexShrink', 'animationName']
const traits = (button) => button.evaluate((el, [style, spinnerStyle]) => {
  const ring0 = (node) => node.getBoundingClientRect().width
  const toRgb = (hex) => { const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.trim().slice(at, at + 2), 16)); return `rgb(${r}, ${g}, ${b})` }
  const pick = (node, names) => Object.fromEntries(names.map((name) => [name, getComputedStyle(node)[name]]))
  const spinner = el.firstElementChild
  // the base ring turns with the Web Animations API (slowly with reduced motion): a turning box is not where it sits, so the
  // layout is measured with the turn stopped
  const turning = spinner.getAnimations().length
  spinner.getAnimations().forEach((turn) => turn.cancel())
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let text = null
  for (let node = walker.nextNode(); node; node = walker.nextNode()) if (node.textContent.trim()) text = node
  const range = document.createRange()
  range.selectNodeContents(text)
  const label = range.getBoundingClientRect()
  const ring = spinner.getBoundingClientRect()
  const box = el.getBoundingClientRect()
  return {
    button: pick(el, style),
    border: pick(el, ['borderTopColor', 'borderTopWidth', 'borderTopStyle']),
    sides: { start: parseFloat(getComputedStyle(el).paddingLeft) + parseFloat(getComputedStyle(el).borderLeftWidth), end: parseFloat(getComputedStyle(el).paddingRight) + parseFloat(getComputedStyle(el).borderRightWidth) },
    spinner: pick(spinner, spinnerStyle),
    ringLook: { round: parseFloat(getComputedStyle(spinner).borderTopLeftRadius) >= ring0(spinner) / 2 || getComputedStyle(spinner).borderTopLeftRadius === '50%', themeColor: toRgb(getComputedStyle(spinner).getPropertyValue('--ui-spinner-color')), themeTrack: toRgb(getComputedStyle(spinner).getPropertyValue('--ui-spinner-track')) },
    turning,
    first: spinner.getAttribute('aria-hidden') === 'true' && ring.right <= label.left + 0.5,
    box: { width: box.width, height: box.height },
    // the spinner against the label: the space between them, the vertical centers, and the label's
    // distance to the end of the button against the spinner's to the start (the row is centered)
    gap: label.left - ring.right,
    centers: ring.top + ring.height / 2 - (label.top + label.height / 2),
    ring: { width: ring.width, height: ring.height },
    label: { width: label.width, height: label.height },
    offset: { start: ring.left - box.left, end: box.right - label.right }
  }
}, [STYLE, SPINNER_STYLE])

// with motion the ring turns in 800 ms (still only with reduced motion)
for (const themeId of ['defaults', 'grill', 'cafe']) {
  test(`busy spinner turns in 800ms with motion: ${themeId}`, async ({ browser }) => {
    const { page, context } = await open(browser, themeId, 1440, { reducedMotion: 'no-preference' })
    const scope = page.locator('[data-testid=submit-state]')
    const turn = await scope.locator('[data-testid=submit-add-busy]').evaluate((el) => el.firstElementChild.getAnimations().map((animation) => animation.effect.getTiming().duration))
    expect(turn).toEqual([800])
    await context.close()
  })
}

// a button at rest: no spinner, its box, border and colors
const rested = (button) => button.evaluate((el) => {
  const box = el.getBoundingClientRect()
  const style = getComputedStyle(el)
  const range = document.createRange()
  range.selectNodeContents(el)
  return { box: { width: box.width, height: box.height }, label: range.getBoundingClientRect().width, border: { borderTopColor: style.borderTopColor, borderTopWidth: style.borderTopWidth, borderTopStyle: style.borderTopStyle }, button: { backgroundColor: style.backgroundColor, color: style.color } }
})

for (const themeId of ['defaults', 'grill', 'cafe']) {
  for (const width of [390, 1440]) {
    test(`busy button: ${themeId} at ${width}px`, async ({ browser }) => {
      const { page, context, errors } = await open(browser, themeId, width)
      const scope = page.locator('[data-testid=submit-state]')
      for (const kind of BUTTONS) {
        const base = await traits(scope.locator(`[data-testid=submit-${kind}-busy]`))
        const baseButton = scope.locator(`[data-testid=submit-${kind}-busy]`)
        // the arc is the theme's spinner color and the track its track (what the store saved), and with reduced
        // motion (the page runs with it) the ring stays still
        expect(base.spinner.borderTopColor).toBe(base.ringLook.themeColor)
        expect(base.spinner.borderRightColor).toBe(base.ringLook.themeTrack)
        expect(base.turning).toBe(0)
        expect(base.ringLook.round).toBe(true)
        // the spinner first, apart from the label by the button's icon_gap, on one centered row
        expect(base.first).toBe(true)
        // what the theme says (the button's icon_gap, the sm ring's diameter and thickness), not what the button says of itself
        const theme = await scope.locator('[data-testid=submit-icon-gap]').evaluate((row) => ({ iconGap: parseFloat(row.dataset.iconGap), diameter: parseFloat(row.dataset.spinnerDiameter), thickness: parseFloat(row.dataset.spinnerThickness) }))
        expect(theme.iconGap, 'the theme has a gap to keep').toBeGreaterThan(0)
        expect(Math.abs(base.gap - theme.iconGap), `${kind}: the ring is the theme's icon_gap (${theme.iconGap}px) from the label, it is ${base.gap}px`).toBeLessThanOrEqual(0.5)
        expect(Math.abs(base.ring.width - theme.diameter), `${kind}: the ring's diameter`).toBeLessThanOrEqual(0.5)
        expect(Math.abs(base.ring.height - theme.diameter)).toBeLessThanOrEqual(0.5)
        expect(parseFloat(base.spinner.borderTopWidth), `${kind}: the ring's thickness`).toBe(theme.thickness)
        expect(Math.abs(base.centers)).toBeLessThanOrEqual(1)
        // the row is centered in the button: the ring starts, and the label ends, at the button's own padding (and border)
        expect(Math.abs(base.offset.start - base.sides.start), `${kind} start room ${base.offset.start}`).toBeLessThanOrEqual(1)
        expect(Math.abs(base.offset.end - base.sides.end), `${kind} end room ${base.offset.end}`).toBeLessThanOrEqual(1)
        expect(base.button.display).toMatch(/^(inline-)?flex$/)
        expect(base.button.flexDirection).toBe('row')
        // the label is visible (not opacity 0 as with loading)
        expect(await baseButton.evaluate((el) => Number(getComputedStyle(el.lastElementChild).opacity))).toBe(1)
        // the height and border it had at rest: it does not jump
        const rest = await rested(scope.locator(`[data-testid=submit-${kind}-rest]`))
        expect(base.border).toEqual(rest.border)
        expect(rest.box.height).toBe(base.box.height)
        // sending makes it wider by the ring and its gap, and by what the sending label says more than the resting one
        const wider = base.box.width - rest.box.width
        const expectedWider = theme.diameter + theme.iconGap + (base.label.width - rest.label)
        expect(Math.abs(wider - expectedWider), `${kind}: ${wider}px wider, ${expectedWider}px expected (ring ${theme.diameter} + gap ${theme.iconGap} + label)`).toBeLessThanOrEqual(1)
        // the state the button had: not disabled, busy, and the resting colors
        await expect(baseButton).toHaveAttribute('aria-busy', 'true')
        await expect(baseButton).toHaveAttribute('aria-disabled', 'true')
        await expect(scope.locator(`[data-testid=submit-${kind}-rest]`)).not.toHaveAttribute('aria-busy', /.*/)
        expect(await baseButton.evaluate((el) => el.disabled)).toBe(false)
        expect(base.button.backgroundColor).toBe(rest.button.backgroundColor)
        expect(base.button.color).toBe(rest.button.color)
      }
      // a click on a button that is sending reaches nothing; one at rest does
      const clicks = async () => JSON.parse(await scope.locator('[data-testid=submit-clicks]').getAttribute('data-clicks'))
      await scope.locator('[data-testid=submit-add-busy]').click({ force: true })
      await scope.locator('[data-testid=submit-place-busy]').click({ force: true })
      expect(await clicks()).toEqual({})
      await scope.locator('[data-testid=submit-add-rest]').click()
      expect(await clicks()).toEqual({ 'add-rest': 1 })
      // it takes focus (it is not disabled)
      await scope.locator('[data-testid=submit-place-busy]').focus()
      expect(await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))).toBe('submit-place-busy')
      expect(errors).toEqual([])
      await context.close()
    })
  }
}

for (const themeId of ['defaults', 'grill']) {
  for (const width of [390, 1440]) {
    test(`the md and lg spinners turn; with reduced motion the button's (sm) stays still and these turn slowly: ${themeId} at ${width}px`, async ({ browser }) => {
      const animation = (page, id) => page.locator(`[data-testid=${id}]`).first().evaluate((el) => {
        const style = getComputedStyle(el)
        return { name: style.animationName, duration: style.animationDuration }
      })
      const turns = (page) => page.locator('[data-testid=submit-state] [data-testid=submit-add-busy]').evaluate((el) => el.firstElementChild.getAnimations().length)
      const moving = await open(browser, themeId, width, { reducedMotion: 'no-preference' })
      expect(await turns(moving.page)).toBeGreaterThan(0)
      expect((await animation(moving.page, 'spinner-md')).duration).toBe('0.8s')
      await moving.context.close()
      const still = await open(browser, themeId, width, { reducedMotion: 'reduce' })
      expect(await turns(still.page)).toBe(0)
      for (const id of ['spinner-md', 'spinner-lg']) {
        const slow = await animation(still.page, id)
        expect(slow.name).not.toBe('none')
        expect(slow.duration).toBe('2.4s')
      }
      await still.context.close()
    })
  }
}
