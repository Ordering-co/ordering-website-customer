/* The HTML of a CMS page (written by the site's owner) made safe and neutral for the theme.

   Every place that paints owner HTML goes through it (`src/__tests__/cmsHtmlGuard.test.js` checks it). It keeps the
   structure (headings, paragraphs, lists, tables, bold, links, images, video, audio, iframes) and drops what
   would change the site: <style>, <link>, inline `style`, `class`, colors and fonts of the owner.
   Shared by the content and help pages, the home, the footer, the sign-up pages, page sections and the archived site.

   Every exported function takes HTML and returns HTML that is safe by itself: it cleans its input first (cleaning
   is idempotent) and works on the DOM of an inert document, never with a regular expression over serialized HTML,
   where a `<table` or `</h1>` inside an attribute value would look like a tag. */

/* kept as they are; any other tag is unwrapped (its children stay) */
const KEEP = new Set([
  'a', 'abbr', 'audio', 'b', 'blockquote', 'br', 'caption', 'cite', 'code', 'col', 'colgroup', 'dd', 'del', 'details', 'div',
  'dl', 'dt', 'em', 'figcaption', 'figure', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'iframe', 'img', 'ins',
  'kbd', 'li', 'mark', 'ol', 'p', 'picture', 'pre', 'q', 's', 'small', 'source', 'span', 'strike', 'strong', 'sub',
  'summary', 'sup', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'time', 'tr', 'u', 'ul', 'video'
])

/* removed with everything inside */
const DROP = new Set([
  'script', 'style', 'link', 'meta', 'base', 'object', 'embed', 'applet', 'noscript', 'template', 'svg', 'math',
  'title', 'head', 'frame', 'frameset', 'noframes', 'noembed', 'textarea', 'select', 'option', 'button'
])

/* attributes allowed per tag (every other attribute is removed, `on*` included; no `autoplay`) */
const ATTRS = {
  a: ['href', 'title', 'target', 'rel'],
  img: ['src', 'srcset', 'alt', 'title'],
  iframe: ['src', 'title', 'allowfullscreen'],
  video: ['src', 'poster', 'controls', 'width', 'height', 'muted', 'loop', 'playsinline'],
  audio: ['src', 'controls', 'muted', 'loop'],
  source: ['src', 'srcset', 'type', 'media'],
  td: ['colspan', 'rowspan'],
  th: ['colspan', 'rowspan', 'scope'],
  ol: ['start'],
  abbr: ['title'],
  q: ['cite'],
  time: ['datetime']
}

/* the owner's own anchors (`id`, `<a name>`, `href="#x"`) keep working under this prefix, so they cannot
   clobber the app's ids or window properties; an id that already starts with `cms-` is ours (cleaning twice is safe).
   Only letters, digits and `_ . : -` survive in an id: it is also written in a link. */
const NS = 'cms-'
const own = (id) => {
  const safe = id.replace(/[^\p{L}\p{N}_.:-]+/gu, '-')
  return safe.startsWith(NS) ? safe : `${NS}u-${safe}`
}

/* schemes by attribute: a link may open the mail or phone app; media only loads over http(s) */
const SCHEMES = {
  href: ['http', 'https', 'mailto', 'tel'],
  src: ['http', 'https'],
  poster: ['http', 'https'],
  cite: ['http', 'https']
}

const isSafeUrl = (value, attr, tag) => {
  // browsers ignore tabs, newlines and control characters inside the scheme: `java\tscript:`
  const url = [...String(value)].filter((ch) => ch.charCodeAt(0) > 32 && ch.charCodeAt(0) !== 127).join('').toLowerCase()
  const scheme = /^([a-z][a-z0-9+.-]*):/.exec(url)
  if (scheme) {
    if (scheme[1] === 'data') return tag === 'img' && attr === 'src' && /^data:image\/(png|jpe?g|gif|webp|avif);base64,/.test(url)
    return SCHEMES[attr].includes(scheme[1])
  }
  // an iframe is never a relative page of this site
  return tag !== 'iframe' || url.startsWith('//')
}

// `srcset` is a list of `url 2x` candidates: each url follows the rules of `src`
const isSafeSrcset = (value, tag) => String(value).split(',').every((candidate) => {
  const url = candidate.trim().split(/\s+/)[0]
  return !url || isSafeUrl(url, 'src', tag)
})

/* kept on every element only with `keepLooks`: the owner's own layout (home, footer, sign-up pages), which
   was designed with them. Neither runs code: `on*`, scripts and `<style>` still go. */
const LOOKS = ['class', 'style']
/* the legacy `<font color>` of saved footers and homes, kept too with `keepLooks` */
const FONT = ['color', 'face', 'size']

const clean = (parent, keepLooks) => {
  for (const node of Array.from(parent.childNodes)) {
    if (node.nodeType === 3) continue
    if (node.nodeType !== 1) { node.remove(); continue } // comments, instructions
    const tag = node.localName
    // not an HTML element (svg and math children included): gone
    if (node.namespaceURI !== 'http://www.w3.org/1999/xhtml' || DROP.has(tag)) { node.remove(); continue }
    if (tag === 'iframe') node.textContent = '' // its raw text is not escaped when serialized
    else clean(node, keepLooks)
    const looks = keepLooks && tag === 'font'
    if (!KEEP.has(tag) && !looks) {
      node.replaceWith(...Array.from(node.childNodes))
      continue
    }
    const id = node.getAttribute('id') || (tag === 'a' ? node.getAttribute('name') : '')
    const allowed = looks ? FONT : ATTRS[tag] || []
    for (const attr of Array.from(node.attributes)) {
      const name = attr.name.toLowerCase()
      if (!allowed.includes(name) && !(keepLooks && LOOKS.includes(name))) node.removeAttribute(attr.name)
      else if (name === 'srcset' ? !isSafeSrcset(attr.value, tag) : SCHEMES[name] && !isSafeUrl(attr.value, name, tag)) node.removeAttribute(attr.name)
    }
    if (id) node.setAttribute('id', own(id))
    if (tag === 'a') {
      const href = node.getAttribute('href')
      if (href?.startsWith('#') && href.length > 1) node.setAttribute('href', `#${own(href.slice(1))}`)
      // any target keeps the opener out; only a new tab is a target worth keeping
      const target = node.getAttribute('target')?.toLowerCase()
      if (target) node.setAttribute('rel', 'noopener noreferrer')
      if (target === '_blank') node.setAttribute('target', '_blank')
      else node.removeAttribute('target')
    }
    if (tag === 'img' || tag === 'iframe') node.setAttribute('loading', 'lazy')
    if (tag === 'iframe' && !node.hasAttribute('src')) node.remove()
  }
}

const parse = (html) => {
  if (typeof html !== 'string' || !html.trim() || typeof window === 'undefined' || !window.DOMParser) return null
  // an inert document: nothing in it runs or loads while it is cleaned
  return new window.DOMParser().parseFromString(html, 'text/html').body
}

/** The page's HTML without scripts, owner styles, classes or unsafe links. '' if there is none.
 *  `{ keepLooks: true }` keeps the owner's `class` and `style` attributes (still no scripts nor `<style>`). */
export const cleanCmsHtml = (html, { keepLooks = false } = {}) => {
  const body = parse(html)
  if (!body) return ''
  clean(body, keepLooks)
  return body.innerHTML
}

// the DOM of the cleaned HTML (null if there is none), for the functions that change it
const parseClean = (html) => parse(cleanCmsHtml(html))

const slugOf = (text) => text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 48)

/** The cleaned HTML of the page with an id on each h2 to h5, and those headings for an index:
 *  `{ html, headings: [{ id, text, level }] }`. The ids come from the order and the text of the
 *  heading, so the same page always gets the same ones; one the owner already set is kept. */
export const cmsOutline = (html) => {
  const body = parseClean(html)
  if (!body) return { html: '', headings: [] }
  const used = new Set(Array.from(body.querySelectorAll('[id]'), (el) => el.id))
  const headings = Array.from(body.querySelectorAll('h2, h3, h4, h5')).flatMap((el, i) => {
    const text = el.textContent.replace(/\s+/g, ' ').trim()
    if (!text) return []
    if (!el.id) {
      let id = `cms-s${i + 1}-${slugOf(text)}`.replace(/-$/, '')
      while (used.has(id)) id += '-x'
      used.add(id)
      el.id = id
    }
    return [{ id: el.id, text, level: Number(el.localName[1]) }]
  })
  return { html: body.innerHTML, headings }
}

const plain = (text) => text.replace(/\s+/g, ' ').trim().toLowerCase()

const firstContent = (parent) => Array.from(parent.childNodes).find((node) => node.nodeType !== 3 || node.textContent.trim())

/** The page's HTML without its first element when that is an h1 to h4 that only repeats the page's name
 *  (the page shows its name as the title). The owner's own wrappers (`<div class="container">`, as the orderingv1
 *  pages have) do not hide it: the first element is looked for inside the divs that open the page. */
export const stripCmsTitle = (html, name) => {
  const body = parseClean(html)
  if (!body) return ''
  let first = firstContent(body)
  while (first?.nodeType === 1 && first.localName === 'div') first = firstContent(first)
  if (name && first?.nodeType === 1 && /^h[1-4]$/.test(first.localName) && plain(first.textContent) === plain(String(name))) first.remove()
  return body.innerHTML
}

/** The page's HTML with its h1 as h2: the page's title is the only h1 of the document. */
export const demoteCmsH1 = (html) => {
  const body = parseClean(html)
  if (!body) return ''
  body.querySelectorAll('h1').forEach((h1) => {
    const h2 = h1.ownerDocument.createElement('h2')
    Array.from(h1.attributes).forEach((attr) => h2.setAttribute(attr.name, attr.value))
    h2.append(...Array.from(h1.childNodes))
    h1.replaceWith(h2)
  })
  return body.innerHTML
}

/** The page's HTML with each table in a box that scrolls sideways and a keyboard can reach (`label` names it). */
export const wrapCmsTables = (html, label) => {
  const body = parseClean(html)
  if (!body) return ''
  body.querySelectorAll('table').forEach((table) => {
    const box = table.ownerDocument.createElement('div')
    box.setAttribute('class', 'cms-table')
    box.setAttribute('role', 'region')
    box.setAttribute('tabindex', '0')
    box.setAttribute('aria-label', String(label ?? ''))
    table.replaceWith(box)
    box.append(table)
  })
  return body.innerHTML
}

/** The minutes it takes to read the page (200 words a minute, at least one). */
export const cmsReadingMinutes = (html) => {
  const words = (parseClean(html)?.textContent || '').split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}
