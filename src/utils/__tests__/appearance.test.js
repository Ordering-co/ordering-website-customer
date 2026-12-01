import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyThemeAppearance, getAppearancePreference, setAppearancePreference } from '../appearance'
import { buildAppTheme } from '../appTheme'
import { renderInactivePage } from '../../../worker/inactiveProject.js'

// The real boot script of index.html, run as the page runs it .
const page = new DOMParser().parseFromString(readFileSync(resolve(process.cwd(), 'index.html'), 'utf8'), 'text/html')
const BOOT = page.getElementById('appearance-boot').textContent
const KEY = 'ordering-appearance'

const html = document.documentElement
const mode = () => [html.getAttribute('data-appearance'), html.style.colorScheme]
const themeColor = () => document.querySelector('meta[name="theme-color"]').getAttribute('content')

let systemDark
let onSystemChange
const setSystem = (dark) => {
  systemDark = dark
  onSystemChange?.()
}

const firstLoad = (appearance, color = {}, darkColor) => ({
  theme: {
    version: 2,
    values: {
      components: appearance === undefined ? {} : { theme: { base: { appearance } } },
      tokens: { color },
      ...(darkColor && { modes: { dark: { color: darkColor } } })
    }
  }
})

const boot = (first) => {
  if (first !== undefined) window.__FIRST_LOAD__ = first
  window.eval(BOOT) // eslint-disable-line no-eval
}

const blockStorage = () => vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('SecurityError') })

const realStorage = window.localStorage

beforeEach(() => {
  systemDark = false
  onSystemChange = undefined
  Object.defineProperty(window, 'localStorage', { configurable: true, get: () => realStorage })
  window.matchMedia = () => ({
    get matches () { return systemDark },
    addEventListener: (_, listener) => { onSystemChange = listener }
  })
  document.head.innerHTML = '<meta name="theme-color" content="#000000">'
})

afterEach(() => {
  vi.restoreAllMocks()
  html.removeAttribute('data-appearance')
  html.removeAttribute('style')
  delete window.__FIRST_LOAD__
  delete window.__APPEARANCE__
})

describe('index.html: the mode before the first paint', () => {
  it('the script is the first thing of <body>: after the worker\'s globals in <head>, before anything painted', () => {
    expect(page.body.firstElementChild.id).toBe('appearance-boot')
    const script = page.getElementById('appearance-boot')
    expect(script.hasAttribute('src') || script.hasAttribute('async') || script.hasAttribute('defer') || script.type === 'module').toBe(false)
  })

  it.each([
    ['both', false, 'light'],
    ['both', true, 'dark'],
    ['light', true, 'light'],
    ['dark', false, 'dark'],
    [undefined, true, 'dark'], // an older schema loses the node: both
    ['auto', true, 'dark']
  ])('appearance %s with a dark system %s is %s', (appearance, dark, expected) => {
    systemDark = dark
    boot(firstLoad(appearance))
    expect(mode()).toEqual([expected, expected])
  })

  it.each([[undefined], [null], [{}], [{ theme: null }], [{ theme: { version: 2, values: { components: null } } }]])('first_load %j follows the system', (first) => {
    systemDark = true
    boot(first)
    expect(mode()).toEqual(['dark', 'dark'])
  })

  it('with both the saved choice wins over the system; a forced mode ignores it', () => {
    window.localStorage.setItem(KEY, 'light')
    systemDark = true
    boot(firstLoad('both'))
    expect(mode()).toEqual(['light', 'light'])
    boot(firstLoad('dark'))
    expect(mode()).toEqual(['dark', 'dark'])
  })

  it.each(['', 'purple', '{"mode":"light"', 'system', 'null'])('a saved %j is no choice', (saved) => {
    window.localStorage.setItem(KEY, saved)
    systemDark = true
    boot(firstLoad('both'))
    expect(mode()).toEqual(['dark', 'dark'])
    expect(getAppearancePreference()).toBe('system')
  })

  it('blocked storage breaks nothing, and the choice holds for the visit', () => {
    blockStorage()
    systemDark = true
    expect(() => boot(firstLoad('both'))).not.toThrow()
    expect(mode()).toEqual(['dark', 'dark'])
    expect(() => setAppearancePreference('light')).not.toThrow()
    expect(mode()).toEqual(['light', 'light'])
    expect(getAppearancePreference()).toBe('light')
    setSystem(true)
    expect(mode()).toEqual(['light', 'light'])
  })

  it('storage that cannot be written does not bring the old choice back', () => {
    window.localStorage.setItem(KEY, 'dark')
    boot(firstLoad('both'))
    vi.spyOn(realStorage, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError') })
    setAppearancePreference('light')
    expect(mode()).toEqual(['light', 'light'])
  })

  it('setAppearancePreference saves the choice; system forgets it and follows the system', () => {
    boot(firstLoad('both'))
    setAppearancePreference('dark')
    expect(window.localStorage.getItem(KEY)).toBe('dark')
    expect(mode()).toEqual(['dark', 'dark'])
    setAppearancePreference('system')
    expect(window.localStorage.getItem(KEY)).toBeNull()
    expect(mode()).toEqual(['light', 'light'])
    expect(getAppearancePreference()).toBe('system')
  })

  it('without a choice it follows the system live; a forced mode does not', () => {
    boot(firstLoad('both'))
    setSystem(true)
    expect(mode()).toEqual(['dark', 'dark'])
    boot(firstLoad('light'))
    setSystem(true)
    expect(mode()).toEqual(['light', 'light'])
  })

  it('without matchMedia it is light', () => {
    window.matchMedia = undefined
    boot(firstLoad('both'))
    expect(mode()).toEqual(['light', 'light'])
  })

  it('theme-color follows the mode: the schema\'s backgrounds, else the theme\'s', () => {
    boot()
    expect(themeColor()).toBe('#FFFFFF')
    setAppearancePreference('dark')
    expect(themeColor()).toBe('#0F0F0F')
    boot(firstLoad('both', { background: '#FAF3E8' }, { background: '#101820' }))
    expect(themeColor()).toBe('#101820')
    setAppearancePreference('light')
    expect(themeColor()).toBe('#FAF3E8')
  })

  it('the script\'s default backgrounds are the schema\'s', () => {
    const theme = buildAppTheme(undefined, null)
    boot()
    expect(themeColor()).toBe(theme.values.tokens.color.background)
    setAppearancePreference('dark')
    expect(themeColor()).toBe(theme.dark.values.tokens.color.background)
  })
})

describe('applyThemeAppearance (a theme that arrives after the boot)', () => {
  it('applies a forced mode and the built theme\'s backgrounds', () => {
    boot()
    applyThemeAppearance(buildAppTheme(undefined, { version: 2, values: { components: { theme: { base: { appearance: 'dark' } } } } }))
    expect(mode()).toEqual(['dark', 'dark'])
    expect(themeColor()).toBe(buildAppTheme(undefined, null).dark.values.tokens.color.background)
  })

  it('a theme forced to light has no dark mode and stays light', () => {
    systemDark = true
    boot()
    applyThemeAppearance(buildAppTheme(undefined, { version: 2, values: { components: { theme: { base: { appearance: 'light' } } } } }))
    expect(mode()).toEqual(['light', 'light'])
    expect(themeColor()).toBe('#FFFFFF')
  })

  it('without the boot script the module does nothing', () => {
    expect(() => setAppearancePreference('dark')).not.toThrow()
    expect(() => applyThemeAppearance(buildAppTheme(undefined, null))).not.toThrow()
    expect(getAppearancePreference()).toBe('system')
    expect(mode()).toEqual([null, ''])
  })
})

describe('the inactive project page', () => {
  const inactive = new DOMParser().parseFromString(renderInactivePage({ info: { reason: 'canceled' }, lang: 'en', apiBase: 'https://a.test', accountsUrl: 'https://b.test' }), 'text/html')
  const run = () => window.eval(inactive.getElementById('mode').textContent) // eslint-disable-line no-eval

  it('sets the mode in <head>, with the saved choice of the same key, else the system', () => {
    expect(inactive.getElementById('mode').parentElement.tagName).toBe('HEAD')
    systemDark = true
    run()
    expect(mode()).toEqual(['dark', 'dark'])
    window.localStorage.setItem(KEY, 'light')
    run()
    expect(mode()).toEqual(['light', 'light'])
  })

  it('blocked storage follows the system', () => {
    blockStorage()
    systemDark = true
    expect(run).not.toThrow()
    expect(mode()).toEqual(['dark', 'dark'])
  })

  it.each([
    ['no store color', undefined, '#f1f0ec', '#161615'],
    ['a color white does not read over', '#ffee00', '#f1f0ec', '#161615'],
    ['a color white reads over', '#7a1f2b', '#7a1f2b', '#fff']
  ])('in dark the notify button with %s is %s', (_, color, background, text) => {
    const markup = renderInactivePage({ info: { reason: 'canceled' }, lang: 'en', apiBase: 'https://a.test', accountsUrl: 'https://b.test', storefront: { logo: 'https://c.test/l.png', theme: { primary_color: color } } })
    expect(markup).toContain(`--btn-dark-bg:${background};--btn-dark-fg:${text}`)
  })
})
