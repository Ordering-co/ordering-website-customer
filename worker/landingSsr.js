import { LANDING_SSR_ID, LANDING_SSR_STYLE_ID } from '../src/pages/Landing/ssrSwap.js'
import { FONT_FALLBACK } from './fontFallback.js'
import { seedDesignOf } from './landingData.js'
import { loadLandingSsr } from './landingSsrBundle.js'
import { buildApiBase, escapeJsonForScript, getThemeSite, pickNonEmptyString } from './seo.js'

/**
 * The landing's server render in the Worker (implementation notes, docs/FULL_WEBSITE.md
 * "render-and-swap"). The page's own components, bundled by vite.ssr.config.js
 * into ./generated/landing-ssr.mjs (`pnpm build`), paint `/`; the client
 * swaps that markup out once its own render is up (src/pages/Landing/ssrSwap.js).
 *
 * What the Worker puts in the page:
 * - `landingSsrMarkup(...)` BEFORE `#root`: the style (the server's CSS and the
 *   rule that hides `#root` while the markup exists) and the markup itself;
 * - `<script>${LANDING_SSR_GUARD}</script>` after it.
 * `landingSsrInjection` builds the whole piece for a request: the markup, the store's data for the
 * client (`window.__LANDING__`, which the page seeds its cache with) and the guard.
 * Without JS the style leaves the markup visible and the empty `#root` hidden.
 * With JS there is never a second page nor a blank one: the markup stays until
 * the app swaps it or the guard drops it.
 */

const escapeHtml = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// The server's markup is a still frame of the page: nothing in it animates. The app starts its own animations (the strip of
// dishes slides) when it renders, so a server markup that was already moving would jump back when the app takes its place.
const SSR_STILL = `#${LANDING_SSR_ID} *,#${LANDING_SSR_ID} *::before,#${LANDING_SSR_ID} *::after{animation:none!important}`

// the longest the markup waits for the app to swap it, in ms
export const LANDING_SSR_MAX_WAIT_MS = 10000

// A markup painted light is not shown to a visitor in dark: the page then loads as without it, with no light
// flash. The whole sheet goes, not just the markup: it paints <body> light and, being in <body>, beats the app's
// global styles. It runs before the markup is read, and only index.html's boot script sets the attribute, so
// without JS the markup stays visible. It follows the attribute (the system may turn while the app loads), and
// after LANDING_SSR_MAX_WAIT_MS with `#root` still empty (the app did not mount) it brings the markup back for
// good: a light page rather than a blank one. It stops when the sheet is gone.
const FOLLOW_MODE = `<script>(function(){var h=document.documentElement,y=document.getElementById('${LANDING_SSR_STYLE_ID}'),css=y.textContent,s=Date.now(),late=false
function sync(){var next=!late&&h.getAttribute('data-appearance')==='dark'?'#${LANDING_SSR_ID}{display:none}':css;if(y.textContent!==next)y.textContent=next}
sync()
var o=new MutationObserver(sync);o.observe(h,{attributes:true,attributeFilter:['data-appearance']})
var i=setInterval(function(){var r=document.getElementById('root');if(Date.now()-s>=${LANDING_SSR_MAX_WAIT_MS}&&r&&!r.firstChild){late=true;sync()}if(late||!y.isConnected){clearInterval(i);o.disconnect()}},250)})()</script>`

// ---- fonts: the markup paints at once, in a fallback that takes the room the font will ------------------------------------
// The theme's font links are in the markup and the page does not wait for the font files (`font-display: swap`): until they
// arrive the text is drawn in the system's Arial, set to the font's width and line metrics (`size-adjust` and the
// overrides: fontFallback.js), so the swap changes the letters and moves no line or block. Only the markup's own CSS
// names the fallback (`'Inter', 'Inter Fallback', sans-serif`); a system without Arial draws `sans-serif` as before.

const ARIAL = { regular: "local('Arial'),local('ArialMT'),local('Arimo')", bold: "local('Arial Bold'),local('Arial-BoldMT'),local('Arimo Bold')" }
const fontIdOf = (name) => String(name).trim().toLowerCase().replace(/\s+/g, '_')
// a name the catalog has: nothing that could close a string or a rule
const knownFont = (name) => /^[A-Za-z][A-Za-z ]*$/.test(String(name)) && Object.hasOwn(FONT_FALLBACK, fontIdOf(name))

/** The weights of a font link: the ones the render says it paints, else those its address asks for (a range: the regular and the bold). */
const weightsOf = ({ weights, href }) => {
  const listed = Array.isArray(weights) ? weights.filter(Number.isFinite) : []
  if (listed.length) return [...new Set(listed)]
  const asked = (String(href).match(/wght@([\d;]+)/)?.[1] || '').split(';').map(Number).filter(Boolean)
  return asked.length ? asked : [400, 700]
}

/**
 * The `@font-face` rules of the fallbacks of these font links (`[{ name, href, weights? }]`): for each family of the
 * catalog and each weight the page paints, the system's Arial at the font's size and line metrics, named `<family> Fallback`.
 * @returns {string} CSS, '' for no known font
 */
export const fontFallbackFaces = (fonts) => {
  const done = new Set()
  return fonts.filter(({ name }) => knownFont(name)).flatMap((font) => {
    const table = FONT_FALLBACK[fontIdOf(font.name)]
    const weights = Object.keys(table).map(Number)
    return weightsOf(font).map((wanted) => {
      // the weight the table has nearest the one painted
      const weight = weights.reduce((best, candidate) => (Math.abs(candidate - wanted) < Math.abs(best - wanted) ? candidate : best))
      const key = `${font.name}|${wanted}`
      if (done.has(key)) return ''
      done.add(key)
      const [size, ascent, descent, gap] = table[weight]
      return `@font-face{font-family:'${font.name} Fallback';src:${wanted >= 600 ? ARIAL.bold : ARIAL.regular};font-weight:${wanted};size-adjust:${size}%;ascent-override:${ascent}%;descent-override:${descent}%;line-gap-override:${gap}%}`
    })
  }).join('')
}

/** The markup's CSS with `'<family>', sans-serif` of each font link made `'<family>', '<family> Fallback', sans-serif`. */
export const withFallbackFamilies = (css, fonts) => fonts.filter(({ name }) => knownFont(name)).reduce(
  (text, { name }) => text.replace(new RegExp(`(['"])${name}\\1\\s*,\\s*sans-serif`, 'g'), (match, quote) => `${quote}${name}${quote},${quote}${name} Fallback${quote},sans-serif`),
  css
)

/**
 * What goes before `#root`: the theme's font links (`fonts`, themeFontLinks: the same id and href App.js gives
 * its own, so the page does not paint in the fallback font and shift; they stay after the swap), the style
 * (hides `#root`, makes the markup a still frame, then the server's CSS) and the markup. `appearance`: the mode
 * the markup is painted in (renderLanding).
 */
export const landingSsrMarkup = ({ html, css, fonts = [], appearance }) => {
  // the CSS lives in a raw-text element: nothing in it may close the tag
  const safeCss = String(css || '').replace(/<\/style/gi, '<\\/style')
  // `data-font-name`: App.js compares the link's `name` property (which markup cannot set; the guard does)
  const links = fonts.map(({ id, name, href }) => `<link id="${escapeHtml(id)}" rel="stylesheet" href="${escapeHtml(href)}" data-font-name="${escapeHtml(name)}">`).join('')
  return `${links}<style id="${LANDING_SSR_STYLE_ID}">#root{display:none}${SSR_STILL}${fontFallbackFaces(fonts)}${withFallbackFamilies(safeCss, fonts)}</style>${appearance === 'light' ? FOLLOW_MODE : ''}<div id="${LANDING_SSR_ID}">${html}</div>`
}

/**
 * Inline script (its source, without the tag): gives the font links the `name` App.js compares (so it keeps
 * them, not a second copy) and, as App.js would, puts the body's family on <body> (App.js skips both when the
 * link is already there), then drops the markup and its style, which shows `#root`, when the app left `/`
 * before mounting the landing (kiosk, a login in the query, verification: App redirects), or, after
 * LANDING_SSR_MAX_WAIT_MS, when `#root` already has the app's own page (an empty `#root` keeps the markup:
 * never a blank page). It stops when the markup is gone. `pathname`: the page the markup is for ('/' for the landing; a
 * custom page's own, worker/pageSsr.js): the app on any other path drops it.
 */
export const landingSsrGuard = (pathname = '/') => `(function(){var s=Date.now(),i,f=document.querySelectorAll('link[data-font-name]');for(var k=0,m;k<f.length;k++){m=f[k].getAttribute('data-font-name');f[k].name=m;if(f[k].id==='body-font-styles')document.body.style.fontFamily=JSON.stringify(m)+', '+JSON.stringify(m+' Fallback')+', sans-serif'}function c(){var n=document.getElementById('${LANDING_SSR_ID}');if(!n){clearInterval(i);return}var r=document.getElementById('root');if((location.pathname.replace(/\\/+$/,'')||'/')!=='${String(pathname).replace(/[^\w/%.~!*()-]/g, '')}'||(Date.now()-s>=${LANDING_SSR_MAX_WAIT_MS}&&r&&r.firstChild)){clearInterval(i);n.remove();var y=document.getElementById('${LANDING_SSR_STYLE_ID}');if(y)y.remove()}}c();i=setInterval(c,250)})()`
export const LANDING_SSR_GUARD = landingSsrGuard()

/**
 * The markup to put before `#root` for these `renderLanding` arguments (see
 * src/pages/Landing/ssr/render.jsx), or null on any error: the page then goes out as
 * before, without the server's paint (fail-open). The bundle is imported on the call,
 * so the routes that never paint the landing do not evaluate it.
 */
export const renderLandingHtml = async (args) => {
  try {
    const { renderLanding } = await loadLandingSsr()
    return landingSsrMarkup(renderLanding(args))
  } catch (_) {
    return null
  }
}

/** Whether the request is a phone's: the client hint when it is there, else the user agent. */
export const isMobileRequest = (request) => {
  const hint = request.headers.get('sec-ch-ua-mobile')
  if (hint) return hint === '?1'
  return /Mobi|Android|iPhone|iPod/i.test(request.headers.get('user-agent') || '')
}

/**
 * What goes before `#root` on `/` of a Full Website, as a string, or null when this page is not painted
 * on the server (no store data, a franchise without stores or with a list the Worker could not read whole) or the render failed: the page then ships
 * as it does without it. `landingData`: fetchLandingData's answer;
 * `config`: the request's config with the site's app id; `firstLoad`: first_load's result;
 * `bootI18n`: fetchBootI18n's.
 */
export const landingSsrInjection = async ({ landingData, theme, site, config, firstLoad, bootI18n, request }) => {
  if (!landingData) return null
  try {
    return await inject({ landingData, theme, site, config, firstLoad, bootI18n, request })
  } catch (_) {
    return null
  }
}

// The fields useFranchiseStores asks for (its STORE_PARAMS; a test keeps them equal): the Worker's list has
// more (header, address_notes...) that the cards never read and the page would carry for nothing.
export const FRANCHISE_STORE_FIELDS = ['id', 'name', 'slug', 'address', 'location', 'schedule', 'timezone', 'logo', 'open', 'phone', 'online_ordering']
const pickStore = (store) => Object.fromEntries(FRANCHISE_STORE_FIELDS.filter((field) => field in store).map((field) => [field, store[field]]))

// the stores as the client's fetchStores leaves them: objects only, each id once (the first wins)
export const pickStores = (list) => list
  .filter((store) => store && typeof store === 'object')
  .map(pickStore)
  .filter((store, index, all) => all.findIndex((seen) => seen.id === store.id) === index)

// ---- the menu in the seed ----------------------------------------------------------------------------------------
// The designs read the menu and the deals (`menu`, `deals`), but each reads little of it, and the page carries it
// twice (the markup and `window.__LANDING__`), so the seed keeps what the chosen design paints. A test renders each
// design with the whole menu and with this one and compares the markup: a design that starts to read more fails it.
// What the client loads after the swap (its quiet refresh) is the whole menu.

// the dishes the design `menu` lists in each category (the schema's maximum of `menu_dishes_per_category`: 3 to 12)
export const MENU_DISHES_PER_CATEGORY = 12
// What the menu and the deals may weigh together in the seed, in BYTES of their JSON in UTF-8 (a dish named in Japanese or Arabic is three
// bytes a character, not the one `string.length` counts), because the page carries the seed twice (the markup and `window.__LANDING__`).
// Over it the deals go without the seed first (their band paints its loading state) and, if the menu alone is still over it, the menu goes
// too (its sections paint their loading state, as before the menu was read). The client's refresh on mount brings both whole.
export const MENU_SEED_MAX_BYTES = 150000
const utf8Bytes = (value) => new TextEncoder().encode(JSON.stringify(value)).length

const dishWith = (...fields) => (dish) => Object.fromEntries(fields.filter((field) => dish[field] !== undefined).map((field) => [field, dish[field]]))
// per design, the dishes of a category: `classic` counts them ("See all N dishes"), `menu` shows the first ones of each
// category as rows, `magazine` names the first ones and prints the lowest price of all
const MENU_DISHES = {
  classic: () => [],
  // a custom page's catering menu (worker/pageSsr.js): every dish with what its row paints; the seed's byte cap below still applies
  // `category_id`: "Add" opens the product with `{ id, category_id }` (CateringMenu)
  all: (dishes) => dishes.map(dishWith('id', 'name', 'description', 'price', 'image', 'category_id')),
  menu: (dishes) => dishes.slice(0, MENU_DISHES_PER_CATEGORY).map(dishWith('id', 'name', 'description', 'price', 'image')),
  magazine: (dishes) => dishes.map(dishWith('id', 'name', 'price'))
}

const slimCategories = (categories, dishesOf) => (Array.isArray(categories)
  ? categories.map(({ id, name, count, dishes }) => ({ id, name, count, dishes: dishesOf(Array.isArray(dishes) ? dishes : []) }))
  : null)

/**
 * The menu and the deals as the seed carries them for a design (`classic`, `menu`, `magazine`): each category keeps
 * its `id`, `name` and `count`, and the dishes that design paints, with the fields it reads. The deals are only
 * the `menu` design's (the others never read them: undefined). Together they must fit MENU_SEED_MAX_BYTES (bytes, not
 * characters): over it the deals are null and, if the menu alone is still over it, the menu too; one that was not read (null) is null:
 * the sections paint their loading state.
 */
export const seedMenuFor = (template, { menu, deals }) => {
  const dishesOf = MENU_DISHES[template] || MENU_DISHES.menu
  const slimMenu = slimCategories(menu, dishesOf)
  // `all` (a custom page's catering menu) carries the deals only when they were read: a page with no such menu seeds what it always did
  const withDeals = template === 'menu' || (template === 'all' && Array.isArray(deals))
  const slimDeals = withDeals ? slimCategories(deals, template === 'all' ? MENU_DISHES.all : (dishes) => dishes.map(dishWith('id', 'name', 'description', 'price', 'image'))) : undefined
  const together = utf8Bytes([slimMenu, slimDeals ?? null]) <= MENU_SEED_MAX_BYTES
  const menuFits = together || (slimMenu && utf8Bytes(slimMenu) <= MENU_SEED_MAX_BYTES)
  return {
    menu: slimMenu && menuFits ? slimMenu : null,
    ...(withDeals && { deals: slimDeals && together ? slimDeals : null })
  }
}

// the visitor's zone for the hours (Cloudflare's `request.cf.timezone`), only when it is a zone Intl knows
export const visitorZoneOf = (request) => {
  const zone = request.cf?.timezone
  if (typeof zone !== 'string') return undefined
  try { return Intl.DateTimeFormat('en', { timeZone: zone }) && zone } catch (_) { return undefined }
}

/**
 * The seed of the store's data (`window.__LANDING__`, `landing` of the server render) from fetchLandingData's answer, or null when
 * there is nothing to paint: not a store's or a franchise's mode, no business, or a franchise whose list is empty or may be cut (the client's
 * refresh would change the cards after the swap). `design`: the design whose menu the seed carries (seedMenuFor); the page's own by default.
 */
export const landingSeedOf = (landingData, theme, design = seedDesignOf(theme)) => {
  const { mode, business, featured, featuredAuto, services, reviews, menu, deals, franchiseBusinesses, franchiseTruncated } = landingData
  // only what the sections show (the Worker's reads are already the public ones: reviewers' names are initials)
  const store = { business, featured, ...(typeof featuredAuto === 'boolean' && { featuredAuto }), services, reviews, ...seedMenuFor(design, { menu, deals }) }
  if (mode === 'single_store') return business ? store : null
  if (mode !== 'franchise') return null
  if (!Array.isArray(franchiseBusinesses) || !franchiseBusinesses.length || franchiseTruncated) return null
  const franchiseStores = pickStores(franchiseBusinesses)
  return franchiseStores.length ? { ...store, franchiseStores } : null
}

/** The store the sections ask for when the theme does not name it (renderLanding's `store`): the theme's, else the site's, else the one read. */
export const landingStoreRef = (theme, site, business) => pickNonEmptyString(getThemeSite(theme)?.business_slug) || pickNonEmptyString(site?.business?.slug) || business?.slug || null

const inject = async ({ landingData, theme, site, config, firstLoad, bootI18n, request }) => {
  const { mode, business, enabledLanguages, navigation } = landingData
  let landing = null
  if (mode === 'single_store' || mode === 'franchise') {
    landing = landingSeedOf(landingData, theme)
    if (!landing) return null
  } else if (mode !== 'marketplace') return null
  const url = new URL(request.url)
  const apiLanguage = config.api?.language ?? 'en'
  const language = (mode === 'marketplace' && bootI18n?.languages_default?.result?.[0]?.code) || apiLanguage
  const markup = await renderLandingHtml({
    envelope: theme,
    landing,
    api: { root: buildApiBase(config), appId: config.app_id, appInternalName: config.app_internal_name },
    store: landingStoreRef(theme, site, business),
    dictionary: bootI18n?.translations?.result || {},
    configs: { ...firstLoad?.configs, ...firstLoad?.features },
    mobile: isMobileRequest(request),
    language,
    enabledLanguages,
    marketplaceSiteName: mode === 'marketplace' ? pickNonEmptyString(site?.name) : undefined,
    location: mode === 'marketplace' ? url.pathname + url.search : undefined,
    hostname: url.hostname,
    visitorZone: visitorZoneOf(request),
    navigation
  })
  if (!markup) return null
  const seedData = landing || (enabledLanguages && { enabledLanguages })
  const seed = seedData ? `<script>window.__LANDING__ = ${escapeJsonForScript(seedData)};</script>` : ''
  // the navigation the header and the footer were painted with: the client starts from it (src/utils/siteNavigation.js)
  const navigationSeed = navigation ? `<script>window.__SITE_NAVIGATION__ = ${escapeJsonForScript({ ...navigation, language: apiLanguage })};</script>` : ''
  return `${markup}${seed}${navigationSeed}<script>${LANDING_SSR_GUARD}</script>`
}
