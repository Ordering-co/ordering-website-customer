import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// The design system's pieces in a real Chromium, against the app's own global
// CSS (ThemeProvider's GlobalStyle): what jsdom cannot say, because it does not
// compile Tailwind nor resolve the cascade. No server: the fixture (a few
// legacy elements and the pieces, e2e/design/fixture.jsx) is bundled in memory
// and put in the page with setContent. Seconds, no network.
//
// The classes the pieces write that generate no rule are asserted apart, by the
// vitest test components/__tests__/classes.test.js (it needs no browser).

let bundle
// The hook shares the 60 s of a test by default and a cold bundle (Tailwind and the whole fixture) took ~1.1 min:
// give it its own, explicit, 180 s.
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture()
})

// `legacyPopup`: 'before' or 'after' the Dialog opens, the legacy Popup's root is added to the body.
const open = async (browser, themeId, contextOptions = {}, { legacyPopup, values } = {}) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', ...contextOptions })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${bundle.css}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  if (legacyPopup === 'before') await page.evaluate(() => window.openLegacyPopup())
  await page.evaluate(([id, values]) => window.mountScene(id, values), [themeId, values])
  await page.locator('[data-slot=dialog-title]').waitFor()
  if (legacyPopup === 'after') await page.evaluate(() => window.openLegacyPopup())
  return { page, context, errors }
}

const computed = (page, selector, props) => page.$eval(selector, (el, names) => {
  const style = getComputedStyle(el)
  return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)]))
}, props)

const TEXT = ['font-family', 'font-size', 'font-weight']
const TITLE = '[data-slot=dialog-title]'

test.describe('the app\'s global CSS and the pieces\' typography', () => {
  test('a theme that names its own text for the modal title, the button and the field: the piece\'s text wins over the global rules', async ({ browser }) => {
    const { page, context, errors } = await open(browser, 'typefaces')
    // (the global rules of the same page, as the legacy elements get them)
    const legacyHeading = await computed(page, '#legacy-h2', TEXT)
    expect(legacyHeading['font-size']).toBe('24px')
    expect(legacyHeading['font-weight']).toBe('600')
    expect(legacyHeading['font-family']).toContain('Montserrat')

    expect(await computed(page, TITLE, TEXT)).toEqual({ 'font-family': expect.stringContaining('Playfair Display'), 'font-size': '18px', 'font-weight': '400' })
    expect(await computed(page, '#piece-button', TEXT)).toEqual({ 'font-family': expect.stringContaining('Playfair Display'), 'font-size': '18px', 'font-weight': '500' })
    expect((await computed(page, '#piece-input', TEXT))['font-family']).toContain('Playfair Display')
    expect((await computed(page, '#piece-input', TEXT))['font-size']).toBe('18px')
    expect(errors).toEqual([])
    await context.close()
  })

  test('the legacy elements keep the global rules: headings are the theme\'s level, a button or a field takes the page\'s font', async ({ browser }) => {
    const { page, context } = await open(browser, 'typefaces')
    const body = (await computed(page, 'body', ['font-family']))['font-family']
    expect(body).toContain('Archivo')
    expect((await computed(page, '#legacy-button', ['font-family']))['font-family']).toBe(body)
    expect((await computed(page, '#legacy-input', ['font-family']))['font-family']).toBe(body)
    await context.close()
  })

  test('a theme that names no font for them: the title is a heading, the button and the field take the page\'s font, as before', async ({ browser }) => {
    const { page, context } = await open(browser, 'defaults')
    const body = (await computed(page, 'body', ['font-family']))['font-family']
    const heading = await computed(page, '#legacy-h2', TEXT)
    expect(heading['font-family']).not.toBe(body)
    expect(await computed(page, TITLE, TEXT)).toEqual(heading)
    expect((await computed(page, '#piece-button', ['font-family']))['font-family']).toBe(body)
    expect((await computed(page, '#piece-input', ['font-family']))['font-family']).toBe(body)
    await context.close()
  })
})

test.describe('the variables of the dialog\'s close button', () => {
  test('are its own: the portal carries none of components.button, so another Button in the dialog reads its own', async ({ browser }) => {
    const { page, context } = await open(browser, 'defaults')
    const portal = await computed(page, '[data-base-ui-portal]', ['--ui-button-height', '--ui-button-background', '--ui-dialog-close-room'])
    expect(portal['--ui-button-height']).toBe('')
    expect(portal['--ui-button-background']).toBe('')
    expect(portal['--ui-dialog-close-room']).toMatch(/^calc\(/)
    const close = await computed(page, '[data-slot=dialog-close-button]', ['--ui-button-height', 'width', 'height'])
    const save = await computed(page, '#dialog-button', ['--ui-button-height', 'height'])
    expect(close['--ui-button-height']).not.toBe('')
    expect(close.width).toBe(close.height)
    // the primary md button is its size, whatever size the close slot has
    expect(save.height).toBe(save['--ui-button-height'])
    await context.close()
  })
})

test.describe('the touch floor of a Button', () => {
  const after = (page, selector) => page.$eval(selector, (el) => ({ minHeight: getComputedStyle(el, '::after').minHeight, minWidth: getComputedStyle(el, '::after').minWidth }))

  test('is 44px with a touch screen wider than the phone cut (a tablet), and not with a mouse', async ({ browser }) => {
    const mouse = await open(browser, 'defaults')
    expect(await mouse.page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(false)
    expect(await after(mouse.page, '#piece-button')).toEqual({ minHeight: '0px', minWidth: '0px' })
    await mouse.context.close()

    const touch = await open(browser, 'defaults', { hasTouch: true, isMobile: true, viewport: { width: 1024, height: 768 } })
    expect(await touch.page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
    expect(await touch.page.evaluate(() => matchMedia('(width < 576px)').matches)).toBe(false)
    for (const selector of ['#piece-button', '#dialog-button', '[data-slot=dialog-close-button]']) {
      expect(await after(touch.page, selector)).toEqual({ minHeight: '44px', minWidth: '44px' })
    }
    await touch.context.close()
  })
})

test.describe('the layer of a Dialog against the legacy Popup', () => {
  // what is on top at the center of the page
  const topLayer = (page) => page.evaluate(() => {
    const el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2)
    if (el.closest('#app-modals')) return 'legacy popup'
    return el.closest('[data-base-ui-portal]') ? 'dialog' : 'page'
  })

  test('the last one opened is on top: a Dialog over a Popup already open, and a Popup opened over the Dialog', async ({ browser }) => {
    const over = await open(browser, 'defaults', {}, { legacyPopup: 'before' })
    expect(await topLayer(over.page)).toBe('dialog')
    await over.context.close()

    const under = await open(browser, 'defaults', {}, { legacyPopup: 'after' })
    expect(await topLayer(under.page)).toBe('legacy popup')
    await under.context.close()
  })
})

test.describe('the node that declares the variables and the node that paints', () => {
  const TRANSPARENT = 'rgba(0, 0, 0, 0)'
  const inline = (page, selector, names) => page.$eval(selector, (el, list) => Object.fromEntries(list.map((name) => [name, el.style.getPropertyValue(name)])), names)

  test('an Input with a suffix: the group declares the field\'s variables, the <input> paints them and makes room for the suffix', async ({ browser }) => {
    const { page, context } = await open(browser, 'defaults')
    const FIELD = '#piece-suffix-input'
    expect((await inline(page, '[data-slot=input-group]', ['--ui-input-padding-x']))['--ui-input-padding-x']).not.toBe('')
    expect((await inline(page, FIELD, ['--ui-input-padding-x']))['--ui-input-padding-x']).toBe('')

    const props = ['font-size', 'border-top-left-radius', 'padding-inline-start', 'padding-inline-end', 'height']
    const plain = await computed(page, '#piece-input', props)
    const suffixed = await computed(page, FIELD, props)
    // painted as the plain field is, but with room at the end for the suffix
    expect(suffixed).toEqual({ ...plain, 'padding-inline-end': suffixed['padding-inline-end'] })
    expect(parseFloat(suffixed['padding-inline-end'])).toBeGreaterThan(parseFloat(plain['padding-inline-end']))
    expect(parseFloat(plain['padding-inline-start'])).toBeGreaterThan(0)
    await context.close()
  })

  test('a Dialog: the portal declares the modal\'s variables, the backdrop and the panel paint them, and each Button reads its own', async ({ browser }) => {
    const { page, context } = await open(browser, 'defaults')
    const portal = await inline(page, '[data-base-ui-portal]', ['--ui-modal-background', '--ui-modal-overlay'])
    expect(portal['--ui-modal-background']).not.toBe('')
    expect(portal['--ui-modal-overlay']).not.toBe('')
    // (neither the backdrop nor the panel declare them: they inherit)
    expect(await inline(page, '[data-slot=dialog-content]', ['--ui-modal-background'])).toEqual({ '--ui-modal-background': '' })
    expect((await computed(page, '[data-slot=dialog-overlay]', ['background-color']))['background-color']).not.toBe(TRANSPARENT)
    expect((await computed(page, '[data-slot=dialog-content]', ['background-color']))['background-color']).not.toBe(TRANSPARENT)

    // two Buttons of the body with different appearances, and the close with its own
    const backgrounds = {}
    for (const [name, selector] of [['solid', '#dialog-button'], ['outline', '#dialog-outline-button'], ['close', '[data-slot=dialog-close-button]']]) {
      backgrounds[name] = (await computed(page, selector, ['background-color']))['background-color']
    }
    expect(backgrounds.outline).toBe(TRANSPARENT)
    expect(backgrounds.solid).not.toBe(TRANSPARENT)
    expect(backgrounds.close).not.toBe(backgrounds.solid)
    expect((await computed(page, '#dialog-outline-button', ['--ui-button-background']))['--ui-button-background'])
      .not.toBe((await computed(page, '#dialog-button', ['--ui-button-background']))['--ui-button-background'])
    await context.close()
  })
})

for (const width of [390, 1440]) {
  for (const mobileSearchHeight of [undefined, 60]) {
    test(`search inherits the input platform height at ${width}px with search override ${mobileSearchHeight ?? 'absent'}`, async ({ browser }) => {
      const values = {
        components: {
          input: { sizes: { md: { height: 42 } } },
          search_bar: { sizes: { md: { height: 24 } } }
        },
        platforms: {
          mobile_web: {
            components: {
              input: { sizes: { md: { height: 52 } } },
              ...(mobileSearchHeight && { search_bar: { sizes: { md: { height: mobileSearchHeight } } } })
            }
          }
        }
      }
      const { page, context } = await open(browser, 'defaults', { viewport: { width, height: 900 } }, { values })
      try {
        await expect(page.locator('#piece-search')).toHaveCSS('height', width === 390 ? `${mobileSearchHeight ?? 52}px` : '24px')
        for (const selector of ['#piece-input', '#piece-suffix-input']) {
          await expect(page.locator(selector)).toHaveCSS('height', width === 390 ? '52px' : '42px')
        }
      } finally {
        await context.close()
      }
    })
  }
}

for (const width of [390, 1440]) {
  test(`Input paints saved search typography without changing ordinary fields at ${width}px`, async ({ browser }) => {
    const text = { size: 18, line: 1.5, weight: 400, family: 'archivo', letter_spacing: 2, transform: 'uppercase' }
    const values = { components: { search_bar: { base: { text } } } }
    const { page, context } = await open(browser, 'defaults', { viewport: { width, height: 900 } }, { values })
    try {
      await page.locator('main').evaluate((element) => {
        element.style.letterSpacing = '3px'
        element.style.textTransform = 'capitalize'
      })
      const search = page.locator('#piece-search')
      await expect(search).toHaveCSS('letter-spacing', '2px')
      await expect(search).toHaveCSS('text-transform', 'uppercase')
      for (const selector of ['#piece-input', '#piece-suffix-input']) {
        await expect(page.locator(selector)).toHaveCSS('letter-spacing', 'normal')
        await expect(page.locator(selector)).toHaveCSS('text-transform', 'none')
      }
    } finally {
      await context.close()
    }
  })
}
