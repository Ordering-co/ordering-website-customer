import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORE_PARAMS } from '../../pages/Landing/useFranchiseStores'
import { FRANCHISE_STORE_FIELDS, LANDING_SSR_GUARD, LANDING_SSR_MAX_WAIT_MS, MENU_DISHES_PER_CATEGORY, MENU_SEED_MAX_BYTES, landingSsrGuard, fontFallbackFaces, landingSsrMarkup, renderLandingHtml, seedMenuFor, withFallbackFamilies } from '../../../worker/landingSsr.js'
import schema from '../../../product.schema.json'

describe('landingSsrMarkup', () => {
  it('the style hides #root and carries the CSS; the markup follows it, in the node the client looks for', () => {
    const markup = landingSsrMarkup({ html: '<main><h1>Casa</h1></main>', css: '.a{color:red}' })
    expect(markup.startsWith('<style id="landing-ssr-style">#root{display:none}')).toBe(true)
    expect(markup.endsWith('.a{color:red}</style><div id="landing-ssr"><main><h1>Casa</h1></main></div>')).toBe(true)
  })

  it('the markup is a still frame: nothing inside animates, and nothing is hidden or held back ', () => {
    const markup = landingSsrMarkup({ html: '<main>x</main>', css: '' })
    const style = new DOMParser().parseFromString(`<body>${markup}</body>`, 'text/html').getElementById('landing-ssr-style').textContent
    // the app starts its own animations (the strip of dishes slides) when it renders: a server markup already moving would jump back
    expect(style).toContain('#landing-ssr *,#landing-ssr *::before,#landing-ssr *::after{animation:none!important}')
    // the page shows at once: no wait for fonts, no visibility rule on the markup, no rescue animation
    expect(style).not.toContain('visibility')
    expect(style).not.toContain('@keyframes')
    expect(style.startsWith('#root{display:none}')).toBe(true)
  })

  it('until a font arrives the markup is drawn in Arial at the font\'s room: one face per weight painted, the family stacks name it ', () => {
    const fonts = [{ id: 'heading-font-styles', name: 'Montserrat', href: 'https://fonts.googleapis.com/css2?family=Montserrat:wght@100..800&display=swap', weights: [400, 700] }, { id: 'body-font-styles', name: 'Open Sans', href: 'https://fonts.googleapis.com/css2?family=Open+Sans:wght@400&display=swap' }]
    const faces = fontFallbackFaces(fonts)
    // Montserrat at 400 and 700 (the regular and the bold Arial), Open Sans at the weight its address asks for
    expect(faces.match(/@font-face/g)).toHaveLength(3)
    expect(faces).toContain("font-family:'Montserrat Fallback';src:local('Arial'),local('ArialMT'),local('Arimo');font-weight:400;size-adjust:")
    expect(faces).toContain("font-family:'Montserrat Fallback';src:local('Arial Bold'),local('Arial-BoldMT'),local('Arimo Bold');font-weight:700;size-adjust:")
    expect(faces).toContain("font-family:'Open Sans Fallback'")
    expect(faces).toMatch(/size-adjust:[\d.]+%;ascent-override:[\d.]+%;descent-override:[\d.]+%;line-gap-override:[\d.]+%/)
    // a font the catalog does not have, or a name that is not one, gets nothing (nothing can leave the rule)
    expect(fontFallbackFaces([{ name: 'Comic Sans', href: '', weights: [400] }, { name: "x';}body{", href: '' }])).toBe('')

    const css = withFallbackFamilies(".a{font-family:'Montserrat',sans-serif}.b{font-family:'Open Sans', sans-serif}.c{font-family:'Other',sans-serif}.d{font-family:inherit}", fonts)
    expect(css).toBe(".a{font-family:'Montserrat','Montserrat Fallback',sans-serif}.b{font-family:'Open Sans','Open Sans Fallback',sans-serif}.c{font-family:'Other',sans-serif}.d{font-family:inherit}")
    // in the markup: the faces and the stacks are in the style, the links stay as they were
    const markup = landingSsrMarkup({ html: '<p>x</p>', css: ".a{font-family:'Montserrat',sans-serif}", fonts })
    const style = new DOMParser().parseFromString(`<body>${markup}</body>`, 'text/html').getElementById('landing-ssr-style').textContent
    expect(style).toContain("@font-face{font-family:'Montserrat Fallback'")
    expect(style).toContain("font-family:'Montserrat','Montserrat Fallback',sans-serif")
  })

  it('the theme\'s font links come first, with the id and href App.js gives its own, escaped', () => {
    const markup = landingSsrMarkup({ html: '', css: '', fonts: [{ id: 'body-font-styles', name: 'Inter', href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400&display=swap' }, { id: 'heading-font-styles', name: 'A"B', href: 'https://f.test/?a=1&b=2' }] })
    const page = new DOMParser().parseFromString(`<body>${markup}</body>`, 'text/html')
    const links = [...page.querySelectorAll('link[id$="-font-styles"]')]
    expect(links.map((link) => [link.id, link.rel, link.getAttribute('href'), link.dataset.fontName])).toEqual([
      ['body-font-styles', 'stylesheet', 'https://fonts.googleapis.com/css2?family=Inter:wght@400&display=swap', 'Inter'],
      ['heading-font-styles', 'stylesheet', 'https://f.test/?a=1&b=2', 'A"B']
    ])
    expect(markup.startsWith('<link')).toBe(true)
  })

  // with `both` the server paints light; it cannot know the visitor's mode
  // `mode`: what index.html's boot script set, or nothing (no JS: bots, readers). Runs the markup's own script.
  it.each([
    ['without JS', null, ['block', 'none'], true],
    ['for a visitor in light', 'light', ['block', 'none'], true],
    // no light flash: nothing of the server's sheet is left to paint <body> light or hide the app
    ['for a visitor in dark', 'dark', ['none', 'block'], false]
  ])('a light markup %s', (_, mode, expected, keepsCss) => {
    document.body.innerHTML = `${landingSsrMarkup({ html: '<h1>Casa</h1>', css: 'body{background-color:#FFFFFF}', appearance: 'light' })}<div id="root">app</div>`
    try {
      if (mode) {
        document.documentElement.setAttribute('data-appearance', mode)
        window.eval(document.querySelector('script').textContent) // eslint-disable-line no-eval
      }
      expect(['landing-ssr', 'root'].map((id) => getComputedStyle(document.getElementById(id)).display)).toEqual(expected)
      expect(document.getElementById('landing-ssr-style').textContent.includes('#FFFFFF')).toBe(keepsCss)
    } finally {
      document.documentElement.removeAttribute('data-appearance')
      document.body.innerHTML = ''
    }
  })

  describe('while the app loads, for a light markup', () => {
    const html = document.documentElement
    const shown = () => getComputedStyle(document.getElementById('landing-ssr')).display === 'block'
    // the markup's script, then the guard, as the page runs them; the MutationObserver answers in a microtask
    const load = (mode) => {
      document.body.innerHTML = `${landingSsrMarkup({ html: '<h1>Casa</h1>', css: 'body{background-color:#FFFFFF}', appearance: 'light' })}<div id="root"></div>`
      html.setAttribute('data-appearance', mode)
      window.eval(document.querySelector('script').textContent) // eslint-disable-line no-eval
      window.eval(LANDING_SSR_GUARD) // eslint-disable-line no-eval
    }
    const turn = async (mode) => {
      html.setAttribute('data-appearance', mode)
      await vi.advanceTimersByTimeAsync(0)
    }
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => {
      vi.useRealTimers()
      html.removeAttribute('data-appearance')
      document.body.innerHTML = ''
    })

    it('the mode turning dark drops it, and turning light brings it back', async () => {
      load('light')
      await turn('dark')
      expect(shown()).toBe(false)
      expect(document.getElementById('landing-ssr-style').textContent).not.toContain('#FFFFFF')
      await turn('light')
      expect(shown()).toBe(true)
      expect(document.getElementById('landing-ssr-style').textContent).toContain('#FFFFFF')
    })

    it('an app that never mounts (it threw at boot) brings the markup back after the limit, for good: never a blank page', async () => {
      load('dark')
      await vi.advanceTimersByTimeAsync(LANDING_SSR_MAX_WAIT_MS - 250)
      expect(shown()).toBe(false)
      await vi.advanceTimersByTimeAsync(500)
      expect(shown()).toBe(true)
      await turn('light')
      await turn('dark')
      expect(shown()).toBe(true)
    })

    it('an app that rendered and then died before the limit brings it back too', async () => {
      load('dark')
      document.getElementById('root').innerHTML = '<p>spinner</p>'
      await vi.advanceTimersByTimeAsync(2000)
      document.getElementById('root').innerHTML = ''
      await vi.advanceTimersByTimeAsync(LANDING_SSR_MAX_WAIT_MS)
      expect(shown()).toBe(true)
    })

    it('a mounted app keeps it hidden until the guard takes it out, and nothing keeps running', async () => {
      load('dark')
      document.getElementById('root').innerHTML = '<p>app</p>'
      await vi.advanceTimersByTimeAsync(LANDING_SSR_MAX_WAIT_MS - 250)
      expect(shown()).toBe(false)
      await vi.advanceTimersByTimeAsync(750)
      expect(document.getElementById('landing-ssr')).toBeNull()
      expect(document.getElementById('landing-ssr-style')).toBeNull()
      expect(vi.getTimerCount()).toBe(0)
    })
  })

  it('the script comes between the style and the markup, so it runs before the markup is read', () => {
    expect(landingSsrMarkup({ html: 'x', css: '', appearance: 'light' })).toMatch(/<\/style><script>[^<]+<\/script><div id="landing-ssr">/)
  })

  it('a markup painted dark (a store forced to dark) is never dropped', () => {
    expect(landingSsrMarkup({ html: '', css: '', appearance: 'dark' })).not.toContain('<script')
  })

  it('a CSS that tries to close the style tag cannot', () => {
    const markup = landingSsrMarkup({ html: '', css: '.a::after{content:"</style><script>alert(1)</script>"}' })
    expect(markup.match(/<\/style/gi)).toHaveLength(1)
    const page = new DOMParser().parseFromString(`<body>${markup}</body>`, 'text/html')
    expect(page.querySelectorAll('script')).toHaveLength(0)
    expect(page.getElementById('landing-ssr-style').textContent).toContain('alert(1)')
  })
})

describe('LANDING_SSR_GUARD', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    document.body.innerHTML = '<style id="landing-ssr-style">#root{display:none}</style><div id="landing-ssr">server</div><div id="root"></div>'
  })
  afterEach(() => {
    vi.useRealTimers()
    window.history.replaceState(null, '', '/')
  })

  // the page runs it inline; here eval does, over the fake timers
  // eslint-disable-next-line no-eval
  const run = () => window.eval(LANDING_SSR_GUARD)
  const present = () => [!!document.getElementById('landing-ssr'), !!document.getElementById('landing-ssr-style')]

  it('on / before the limit it leaves the markup and its style', () => {
    run()
    vi.advanceTimersByTime(LANDING_SSR_MAX_WAIT_MS - 1000)
    expect(present()).toEqual([true, true])
  })

  it('it drops them as soon as the page is not / (the app redirected before mounting the landing)', () => {
    run()
    vi.advanceTimersByTime(500)
    window.history.replaceState(null, '', '/kiosk')
    vi.advanceTimersByTime(250)
    expect(present()).toEqual([false, false])
  })

  it('a custom page\'s guard ignores the trailing slash of the address (/page/foo/ is /page/foo)', () => {
    window.history.replaceState(null, '', '/page/foo/')
    window.eval(landingSsrGuard('/page/foo')) // eslint-disable-line no-eval
    expect(present()).toEqual([true, true])
    window.history.replaceState(null, '', '/page/bar/')
    vi.advanceTimersByTime(250)
    expect(present()).toEqual([false, false])
  })

  it('on a path that is not / when it starts, it drops them at once', () => {
    window.history.replaceState(null, '', '/order')
    run()
    expect(present()).toEqual([false, false])
  })

  it('past the limit, with the app\'s own page in #root, it drops them and #root is visible again (no second page)', () => {
    run()
    document.getElementById('root').innerHTML = '<main>app</main>'
    vi.advanceTimersByTime(LANDING_SSR_MAX_WAIT_MS + 250)
    expect(present()).toEqual([false, false])
    expect(document.getElementById('root')).not.toBeNull()
    expect(document.querySelector('style')).toBeNull()
  })

  it('past the limit with #root still empty it keeps the markup (never a blank page) and drops it when the app paints something else', () => {
    run()
    vi.advanceTimersByTime(LANDING_SSR_MAX_WAIT_MS * 3)
    expect(present()).toEqual([true, true])
    document.getElementById('root').innerHTML = '<main>app</main>'
    vi.advanceTimersByTime(250)
    expect(present()).toEqual([false, false])
  })

  it('a route change drops them even with #root empty and before the limit', () => {
    run()
    window.history.replaceState(null, '', '/menu')
    vi.advanceTimersByTime(250)
    expect(present()).toEqual([false, false])
  })

  it('it gives the font links the name App.js compares (a link in markup has no `name` property)', () => {
    document.body.insertAdjacentHTML('afterbegin', '<link id="body-font-styles" rel="stylesheet" href="about:blank" data-font-name="Inter">')
    run()
    expect(document.getElementById('body-font-styles').name).toBe('Inter')
    // and the body's family, as App.js puts it
    expect(document.body.style.fontFamily).toBe('"Inter", "Inter Fallback", sans-serif')
    document.getElementById('body-font-styles').remove()
    document.body.style.fontFamily = ''
  })

  it('it does not wait for fonts nor touch the markup\'s visibility', () => {
    expect(LANDING_SSR_GUARD).not.toContain('visibility')
    expect(LANDING_SSR_GUARD).not.toContain('document.fonts')
  })

  it('once the app swapped it, it stops looking', () => {
    run()
    document.getElementById('landing-ssr').remove()
    const clear = vi.spyOn(window, 'clearInterval')
    vi.advanceTimersByTime(250)
    expect(clear).toHaveBeenCalled()
  })
})

describe('renderLandingHtml', () => {
  it('without the bundle (not built) or on any error it answers null: the page goes out as before', async () => {
    await expect(renderLandingHtml({ envelope: {} })).resolves.toBeNull()
  })
})

describe('FRANCHISE_STORE_FIELDS', () => {
  it('are the fields the client\'s useFranchiseStores asks for (the Worker cannot import them): the seed is what its own read would give', () => {
    expect(FRANCHISE_STORE_FIELDS.join(',')).toBe(STORE_PARAMS)
  })
})

describe('seedMenuFor (the menu and the deals in the seed)', () => {
  const dish = (id) => ({ id, name: `Dish ${id}`, description: `About ${id}`, price: 10 + id, image: `https://img.test/${id}.jpg`, slug: `dish-${id}`, category_id: 3 })
  const category = (id, count) => ({ id, name: `Category ${id}`, count, dishes: Array.from({ length: count }, (_, n) => dish(id * 100 + n)) })
  const menu = [category(1, 20), category(2, 3)]
  const deals = [category(9, 2)]

  it('classic counts the dishes: categories with their count and no dishes, and no deals', () => {
    const seed = seedMenuFor('classic', { menu, deals })
    expect(seed.menu.map(({ id, name, count, dishes }) => [id, name, count, dishes.length])).toEqual([[1, 'Category 1', 20, 0], [2, 'Category 2', 3, 0]])
    expect('deals' in seed).toBe(false)
  })

  it('menu keeps the first dishes of each category (the most the design lists) with the fields its rows read, and the deals', () => {
    const seed = seedMenuFor('menu', { menu, deals })
    expect(seed.menu[0].dishes).toHaveLength(MENU_DISHES_PER_CATEGORY)
    expect(seed.menu[0].count).toBe(20)
    expect(seed.menu[1].dishes).toHaveLength(3)
    expect(Object.keys(seed.menu[0].dishes[0]).sort()).toEqual(['description', 'id', 'image', 'name', 'price'])
    expect(seed.deals[0].dishes.map((item) => item.id)).toEqual([900, 901])
  })

  it('magazine keeps every dish (the card prints the lowest price of the section) with its id, name and price only, and no deals', () => {
    const seed = seedMenuFor('magazine', { menu, deals })
    expect(seed.menu[0].dishes).toHaveLength(20)
    expect(Object.keys(seed.menu[0].dishes[0]).sort()).toEqual(['id', 'name', 'price'])
    expect('deals' in seed).toBe(false)
  })

  it('the cap of dishes per category is the schema\'s maximum of the setting that decides it', () => {
    const found = JSON.stringify(schema).match(/"menu_dishes_per_category":\s*\{[\s\S]*?"max":\s*(\d+)/)
    expect(MENU_DISHES_PER_CATEGORY).toBe(Number(found[1]))
  })

  it('a menu that was not read is null, an empty one is [] (a seeded answer), and an unknown design is the default\'s', () => {
    expect(seedMenuFor('menu', { menu: null, deals: undefined })).toEqual({ menu: null, deals: null })
    expect(seedMenuFor('menu', { menu: [], deals: [] })).toEqual({ menu: [], deals: [] })
    expect(seedMenuFor('unknown', { menu, deals }).menu[0].dishes).toHaveLength(MENU_DISHES_PER_CATEGORY)
  })

  it('a seed that does not fit MENU_SEED_MAX_BYTES goes without the menu (the sections load it), whatever the design', () => {
    const huge = Array.from({ length: 40 }, (_, id) => ({ id, name: `C${id}`, count: 400, dishes: Array.from({ length: 400 }, (__, n) => ({ id: id * 1000 + n, name: 'A long dish name for the card', price: 9.5 })) }))
    expect(JSON.stringify(huge).length).toBeGreaterThan(MENU_SEED_MAX_BYTES)
    expect(seedMenuFor('magazine', { menu: huge }).menu).toBeNull()
    // the classic design only counts: the same menu fits
    expect(seedMenuFor('classic', { menu: huge }).menu).toHaveLength(40)
  })

  it('the cap is in bytes of UTF-8, not characters: a menu in Japanese that is under it in characters but over it in bytes goes without', () => {
    const japanese = Array.from({ length: 10 }, (_, id) => ({ id, name: `丼${id}`, count: 100, dishes: Array.from({ length: 100 }, (__, n) => ({ id: id * 1000 + n, name: '丼'.repeat(60), price: 9.5 })) }))
    const json = JSON.stringify(japanese)
    expect(json.length).toBeLessThan(MENU_SEED_MAX_BYTES)
    expect(new TextEncoder().encode(json).length).toBeGreaterThan(MENU_SEED_MAX_BYTES)
    expect(seedMenuFor('magazine', { menu: japanese }).menu).toBeNull()
  })

  it('the cap is for the menu and the deals together: over it the deals go without and the menu stays when it fits alone', () => {
    const rows = (first) => Array.from({ length: 6 }, (_, id) => ({ id: first + id, name: `Category ${id}`, count: 12, dishes: Array.from({ length: 12 }, (__, n) => ({ id: (first + id) * 100 + n, name: `Dish ${n}`, description: 'x'.repeat(1200), price: 9.5, image: 'https://img.test/a.jpg' })) }))
    const [big, otherBig] = [rows(1), rows(50)]
    const bytes = (value) => new TextEncoder().encode(JSON.stringify(value)).length
    const alone = seedMenuFor('menu', { menu: big, deals: [] })
    expect(bytes(alone.menu)).toBeLessThanOrEqual(MENU_SEED_MAX_BYTES)
    expect(bytes(alone.menu) * 2).toBeGreaterThan(MENU_SEED_MAX_BYTES)
    // each fits alone, both together do not
    const both = seedMenuFor('menu', { menu: big, deals: otherBig })
    expect(both.menu).toEqual(alone.menu)
    expect(both.deals).toBeNull()
  })
})
