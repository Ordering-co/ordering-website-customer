// Layout audit of a rendered page: what a green test does not see and a customer does. It reads the DOM (no screenshots)
// and reports, as data:
//
//   text-spills      a text (or a control's icon) sticks out of the box that holds it: the label that runs past the button
//   text-cut         a clipping box (overflow hidden/clip) cuts a text partly, with no «…» or line-clamp to say so
//   overlap          the text lines or the controls of two different elements cross each other
//   icon-misaligned  the icon of a control is not on the line of its label (or an icon-only control's icon is off center)
//   page-scrolls-x   the page scrolls sideways
//
// Two uses.
//   1. In a spec, an assertion over the state on screen:  `expect(await auditLayout(page, { within: '[data-x]' })).toEqual([])`
//      (`expectNoLayoutDefects(page, label)` does both).
//   2. Over the whole suite, with no change to any spec: E2E_LAYOUT_AUDIT_DIR=<dir> makes the `app` fixture of
//      e2e/lib/fixtures.js watch every page it opens (an audit after each burst of DOM changes and on each resize, so a
//      dialog, a menu or a state a spec opens is audited too) and write each distinct finding to <dir>/audit.jsonl.
//      E2E_TEXT_SCALE=140 also sets the text 40 % bigger. Triage the file; it is a finder, not a gate.
//
// `layoutAudit` is serialized into the page: it must stay self-contained.
export function layoutAudit (rootSelector) {
  const TOL = 1.5
  const found = []
  const root = (rootSelector && document.querySelector(rootSelector)) || document.body
  const styles = new Map()
  const styleOf = (el) => { let s = styles.get(el); if (!s) { s = getComputedStyle(el); styles.set(el, s) } return s }
  const shown = (el) => {
    if (typeof el.checkVisibility === 'function') return el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    const s = styleOf(el)
    return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0
  }
  const rectOf = (el) => el.getBoundingClientRect()
  const INTERACTIVE = 'button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=link],[role=menuitem],[role=option],[role=checkbox],[role=radio],[role=switch]'
  const interactiveOf = (el) => el.closest?.(INTERACTIVE)

  const nameOf = (el) => {
    const parts = []
    for (let node = el, i = 0; node && node !== document.body && i < 4; node = node.parentElement, i++) {
      let part = node.tagName.toLowerCase()
      const id = node.getAttribute('data-testid') || node.getAttribute('data-test') || node.getAttribute('data-doc-control') || node.getAttribute('data-doc-section') || node.getAttribute('data-slot') || node.getAttribute('aria-label')
      if (id) part += `[${id.slice(0, 30)}]`
      else if (node.getAttribute('role')) part += `[role=${node.getAttribute('role')}]`
      else if (typeof node.className === 'string' && node.className.trim()) part += `.${node.className.trim().split(/\s+/).slice(0, 2).join('.')}`
      parts.unshift(part)
    }
    return parts.join(' > ')
  }
  const textOfEl = (el) => (el.innerText || el.getAttribute?.('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 50)
  const report = (kind, el, detail, text) => found.push({ kind, where: nameOf(el), text: text ?? textOfEl(el), detail })

  // the nearest ancestor that makes a box of its own (an inline element is just the text's own rectangle)
  const boxOf = (el) => { let node = el; while (node && node !== document.body && ['inline', 'contents'].includes(styleOf(node).display)) node = node.parentElement; return node || document.body }
  const clips = (s, axis) => s[axis] !== 'visible' && s[axis] !== 'auto' && s[axis] !== 'scroll'
  const fixedRootOf = (el) => { for (let node = el; node && node !== document.body; node = node.parentElement) { const p = styleOf(node).position; if (p === 'fixed' || p === 'sticky') return node } return null }
  const absoluteWithin = (el, ancestor) => { for (let node = el; node && node !== ancestor; node = node.parentElement) if (styleOf(node).position === 'absolute') return true; return false }
  // hardOnly: only boxes that cut (hidden/clip); a scroller shows the rest by scrolling
  const clipOf = (el, withSelf, hardOnly) => {
    const clip = { left: -Infinity, right: Infinity, top: -Infinity, bottom: Infinity }
    // an absolutely positioned box is held only by its positioned ancestor (overflow of the static ones in between does not cut it)
    let escapes = false
    let under = withSelf ? null : el
    for (let node = withSelf ? el : el.parentElement; node && node !== document.documentElement; node = node.parentElement) {
      if (under) {
        const position = styleOf(under).position
        if (position === 'fixed') break
        if (position === 'absolute') escapes = true
      }
      const s = styleOf(node)
      const positioned = s.position !== 'static' || s.transform !== 'none' || s.filter !== 'none'
      under = node
      if (escapes && !positioned) continue
      escapes = false
      const x = hardOnly ? clips(s, 'overflowX') : s.overflowX !== 'visible'
      const y = hardOnly ? clips(s, 'overflowY') : s.overflowY !== 'visible'
      if (!x && !y) continue
      const r = rectOf(node)
      if (x) { clip.left = Math.max(clip.left, r.left); clip.right = Math.min(clip.right, r.right) }
      if (y) { clip.top = Math.max(clip.top, r.top); clip.bottom = Math.min(clip.bottom, r.bottom) }
    }
    return clip
  }
  // a scrolling box around the text (the rest of the text is a scroll away)
  const scrollsAround = (el, axis) => { for (let node = el; node && node !== document.body; node = node.parentElement) { const o = styleOf(node)[`overflow${axis}`]; if ((o === 'auto' || o === 'scroll') && (axis === 'X' ? node.scrollWidth > node.clientWidth : node.scrollHeight > node.clientHeight)) return true } return false }
  const ellipsisOf = (el) => { for (let node = el; node && node !== document.body; node = node.parentElement) { const s = styleOf(node); if (s.textOverflow === 'ellipsis' || (s.webkitLineClamp && s.webkitLineClamp !== 'none') || s.lineClamp > 0) return true } return false }

  // ── text nodes ──
  const items = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement
    if (!parent || !node.nodeValue.trim() || parent.closest('script,style,noscript,svg,[hidden]') || !shown(parent)) continue
    const own = rectOf(parent)
    if (own.width <= 1.5 && own.height <= 1.5) continue // visually hidden (clip, 1px): a name for assistive technology
    const box = boxOf(parent)
    const range = document.createRange()
    range.selectNodeContents(node)
    const lines = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5)
    if (!lines.length) continue
    const union = range.getBoundingClientRect()
    const b = rectOf(box)
    if (b.width <= 1 || b.height <= 1) continue // visually hidden helper text
    const clip = clipOf(parent, true)
    const hard = clipOf(parent, true, true)
    const text = node.nodeValue.replace(/\s+/g, ' ').trim().slice(0, 40)
    const s = styleOf(box)
    // sticks out of its own box (horizontal; vertical only for a control or a clipping box, where the height is the box's)
    const ownBoxClips = clips(s, 'overflowX') || clips(s, 'overflowY')
    const spillX = union.right > b.right + TOL || union.left < b.left - TOL
    const spillY = (interactiveOf(box) || ownBoxClips) && (union.bottom > b.bottom + TOL || union.top < b.top - TOL)
    if ((spillX || spillY) && s.overflowX === 'visible' && s.overflowY === 'visible' && !(s.position === 'absolute' && s.display !== 'block')) {
      report('text-spills', box, `text "${text}" ${spillX ? `x ${union.left.toFixed(0)}..${union.right.toFixed(0)}` : `y ${union.top.toFixed(0)}..${union.bottom.toFixed(0)}`} vs box ${spillX ? `${b.left.toFixed(0)}..${b.right.toFixed(0)}` : `${b.top.toFixed(0)}..${b.bottom.toFixed(0)}`}`, text)
    }
    // partly clipped by a clipping ancestor
    const crosses = (lo, hi, from, to) => (lo < from - TOL && hi > from + TOL) || (hi > to + TOL && lo < to - TOL)
    const partX = crosses(union.left, union.right, hard.left, hard.right) && !scrollsAround(parent, 'X')
    const partY = crosses(union.top, union.bottom, hard.top, hard.bottom) && !scrollsAround(parent, 'Y')
    if ((partX || partY) && !ellipsisOf(parent)) report('text-cut', parent, `text "${text}" is cut by a clipping box (${partX ? 'x' : 'y'}): text ${union.left.toFixed(0)},${union.top.toFixed(0)}..${union.right.toFixed(0)},${union.bottom.toFixed(0)} clip ${hard.left.toFixed(0)},${hard.top.toFixed(0)}..${hard.right.toFixed(0)},${hard.bottom.toFixed(0)}`, text)
    for (const line of lines) {
      // only the visible part of a line takes part in an overlap
      const l = Math.max(line.left, clip.left); const r = Math.min(line.right, clip.right)
      const t = Math.max(line.top, clip.top); const bt = Math.min(line.bottom, clip.bottom)
      if (r - l > 1 && bt - t > 1) items.push({ el: parent, text, left: l, right: r, top: t, bottom: bt, fixed: fixedRootOf(parent) })
    }
  }

  // ── controls: children that stick out, icon alignment, and their own boxes for the overlap check ──
  for (const el of root.querySelectorAll(INTERACTIVE)) {
    if (!shown(el)) continue
    const r = rectOf(el)
    if (r.width <= 1 || r.height <= 1) continue
    const clip = clipOf(el)
    if (r.right > clip.left && r.left < clip.right && r.bottom > clip.top && r.top < clip.bottom) {
      // a field is its content box: a suffix button sits in its padding by design
      const cs = styleOf(el)
      const field = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)
      const px = (name) => (field ? parseFloat(cs[name]) || 0 : 0)
      const box = { left: r.left + px('paddingLeft') + px('borderLeftWidth'), right: r.right - px('paddingRight') - px('borderRightWidth'), top: r.top + px('paddingTop') + px('borderTopWidth'), bottom: r.bottom - px('paddingBottom') - px('borderBottomWidth') }
      // an inline link that wraps is one box for each line, not the box that holds them all
      const boxes = cs.display === 'inline' ? [...el.getClientRects()].filter((q) => q.width > 1 && q.height > 1) : [box]
      // a control with no paint of its own (an icon button) has a hit area, not a look: it only counts against another control
      const painted = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none' || parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0 || cs.boxShadow !== 'none'
      for (const q of boxes) {
        items.push({ el, painted, text: textOfEl(el), left: Math.max(q.left, clip.left), right: Math.min(q.right, clip.right), top: Math.max(q.top, clip.top), bottom: Math.min(q.bottom, clip.bottom), fixed: fixedRootOf(el), control: true })
      }
    }
    if (clips(styleOf(el), 'overflowX') || el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') continue
    for (const child of el.querySelectorAll('svg,img')) {
      if (!shown(child) || absoluteWithin(child, el)) continue
      const c = rectOf(child)
      if (c.width <= 1) continue
      if (c.right > r.right + TOL || c.left < r.left - TOL) report('text-spills', child, `icon x ${c.left.toFixed(0)}..${c.right.toFixed(0)} vs control ${r.left.toFixed(0)}..${r.right.toFixed(0)}`, textOfEl(el))
    }
    const icon = [...el.querySelectorAll('svg')].find((svg) => shown(svg) && !absoluteWithin(svg, el) && rectOf(svg).width > 1)
    if (icon) {
      const i = rectOf(icon)
      // the label: the text of the control that is beside the icon (a stacked icon over its label is a column, not a row)
      const inside = items.filter((item) => !item.control && el.contains(item.el) && !absoluteWithin(item.el, el) && (item.left >= i.right - 1 || item.right <= i.left + 1))
      const label = inside.length ? { el: inside[0].el, top: Math.min(...inside.map((x) => x.top)), bottom: Math.max(...inside.map((x) => x.bottom)) } : null
      // a control with more than one line of text (a card that opens) has icons of its own lines, not of one label
      const every = items.filter((item) => !item.control && el.contains(item.el) && !absoluteWithin(item.el, el))
      const lines = every.length ? Math.max(...every.map((x) => x.bottom)) - Math.min(...every.map((x) => x.top)) : 0
      // a label of one line: the icon sits on it (two lines are a design, not a misalignment)
      // a small icon: a card's face or a picture is not an icon on a label's line
      const lineHeight = (el0) => parseFloat(styleOf(el0).lineHeight) || parseFloat(styleOf(el0).fontSize) * 1.4
      if (label && i.height <= 2 * lineHeight(label.el) && lines < 1.4 * lineHeight(label.el) + 2 && label.bottom - label.top < 1.4 * (parseFloat(styleOf(label.el).lineHeight) || parseFloat(styleOf(label.el).fontSize) * 1.4) + 2) {
        const delta = Math.abs((i.top + i.bottom) / 2 - (label.top + label.bottom) / 2)
        if (delta > 3.5) report('icon-misaligned', el, `icon center is ${delta.toFixed(1)}px off the label's line`)
      // (a control with several icons, as a button of stars, has its icons laid out on purpose: only a single icon is centered)
      } else if (!inside.length && !el.textContent.trim() && [...el.querySelectorAll('svg')].filter((svg) => shown(svg) && rectOf(svg).width > 1).length === 1) {
        const dx = Math.abs((i.left + i.right) / 2 - (r.left + r.right) / 2)
        const dy = Math.abs((i.top + i.bottom) / 2 - (r.top + r.bottom) / 2)
        if (dx > 2.5 || dy > 2.5) report('icon-misaligned', el, `icon-only control: icon center is ${dx.toFixed(1)}px / ${dy.toFixed(1)}px off the box center`)
      }
    }
  }

  // ── overlaps between two different elements ──
  const seen = new Set()
  for (let a = 0; a < items.length; a++) {
    for (let b = a + 1; b < items.length; b++) {
      const p = items[a]; const q = items[b]
      if (p.el === q.el || p.el.contains(q.el) || q.el.contains(p.el) || p.fixed !== q.fixed) continue
      if ((p.control && !p.painted && !q.control) || (q.control && !q.painted && !p.control)) continue
      const w = Math.min(p.right, q.right) - Math.max(p.left, q.left)
      const h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top)
      if (w <= 2.5 || h <= 2.5 || w * h < 30) continue
      const common = (() => { let n = p.el; while (n && !n.contains(q.el)) n = n.parentElement; return n })()
      if (absoluteWithin(p.el, common) || absoluteWithin(q.el, common)) continue
      const key = `${nameOf(p.el)}|${nameOf(q.el)}`
      if (seen.has(key)) continue
      seen.add(key)
      report('overlap', p.el, `"${p.text}" and "${q.text}" (${nameOf(q.el)}) share ${w.toFixed(0)}x${h.toFixed(0)}px (${[p, q].map((x) => `${x.left.toFixed(0)},${x.top.toFixed(0)}..${x.right.toFixed(0)},${x.bottom.toFixed(0)}`).join(' vs ')})`, `${p.text} | ${q.text}`)
    }
  }

  if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 || document.body.scrollWidth > document.documentElement.clientWidth + 1) {
    // who goes past the window's edge (their own boxes; a pseudo-element or a text is not here)
    const edge = document.documentElement.clientWidth
    const past = [...root.querySelectorAll('*')].filter((el) => { const r = rectOf(el); return r.width > 0 && (r.right > edge + 1 || r.left < -1) && shown(el) && styleOf(el).position !== 'fixed' }).slice(0, 3).map(nameOf)
    found.push({ kind: 'page-scrolls-x', where: 'document', text: '', detail: `scrollWidth ${Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)} > ${edge}${past.length ? `; past the edge: ${past.join(' | ')}` : ''}` })
  }
  const unique = new Map()
  for (const defect of found) unique.set(`${defect.kind}|${defect.where}|${defect.text}`, defect)
  return [...unique.values()]
}

// What the init script installs when E2E_LAYOUT_AUDIT_DIR is set: it runs `layoutAudit` after each burst of DOM changes
// and on resize, and hands each finding it has not reported before to the Node side (a binding survives navigations).
const observerSource = (auditSource) => `(() => {
  const audit = ${auditSource}
  const reported = new Set()
  let timer = null
  let last = 0
  const run = () => {
    last = Date.now()
    let defects = []
    try { defects = audit() } catch (error) { defects = [{ kind: 'audit-error', where: 'audit', text: '', detail: String(error) }] }
    const fresh = defects.filter((d) => { const key = d.kind + '|' + d.where + '|' + d.text; if (reported.has(key)) return false; reported.add(key); return true })
    if (fresh.length) window.__layoutAuditReport?.(JSON.stringify({ url: location.pathname + location.search, defects: fresh })).catch?.(() => {})
  }
  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(run, Date.now() - last > 2500 ? 50 : 500)
  }
  const start = () => {
    new MutationObserver(schedule).observe(document, { subtree: true, childList: true, characterData: true, attributes: true })
    window.addEventListener('resize', schedule)
    window.addEventListener('load', schedule)
    window.__layoutAuditNow = run
    schedule()
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start()
})()`

// Installs the whole-suite audit on a page. `sink(defects, url)` receives each new finding.
export async function installLayoutAudit (page, sink, { textScale } = {}) {
  await page.exposeFunction('__layoutAuditReport', (json) => { const { url, defects } = JSON.parse(json); sink(defects, url) })
  await page.addInitScript({ content: observerSource(`(${layoutAudit.toString()})`) })
  if (textScale) {
    await page.addInitScript((scale) => {
      document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style')
        style.textContent = `html { font-size: ${scale}% !important; }`
        document.head.append(style)
      })
    }, textScale)
  }
}

// An audit of the state on screen now (optionally inside one element).
export const auditLayout = (page, { within } = {}) => page.evaluate(layoutAudit, within)

// `expect(…).toEqual([])` with a message that says what and where.
export async function expectNoLayoutDefects (page, label, { within, ignore = [] } = {}) {
  const { expect } = await import('@playwright/test')
  const defects = (await auditLayout(page, { within })).filter((d) => !ignore.some((kind) => (typeof kind === 'string' ? kind === d.kind : kind.test(`${d.kind} ${d.where} ${d.text}`))))
  expect(defects.map((d) => `${d.kind}: ${d.where} "${d.text}" ${d.detail}`), `[${label}] layout defects`).toEqual([])
}
