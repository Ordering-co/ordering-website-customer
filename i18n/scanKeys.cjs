'use strict'

/**
 * Shared t('KEY', 'fallback') scanner for generate + verify.
 * Scans src/ (app + submodule). Excludes dynamic-prefix keys like t('DAY' + n).
 */

const fs = require('fs')
const path = require('path')

const ROOT = 'src'
const SUBMODULE = path.join('src', '@', 'components')
const exts = new Set(['.js', '.jsx', '.ts', '.tsx'])

const FALLBACK_OVERRIDES = {
  THE_DRIVER_IS_CLOSE: 'The driver is close',
  ORDER_ATTRIBUTE_CHANGED_FROM_TO: 'Order _attribute_ changed from _from_ to _to_.',
  ORDER_ATTRIBUTE_CHANGED_TO: 'Order _attribute_ changed to _to_.',
  ESTIMATED_DELIVERY_TIME: 'Estimated delivery time: _min_ min.',
  ESTIMATED_PREPARATION_TIME: 'Estimated preparation time: _min_ min.',
  DRIVER_ASSIGNED_AS_DRIVER: '_driver_ was assigned as driver.',
  DRIVER_UNASSIGNED: 'Driver unassigned',
  APP_ID: 'App ID',
  AUTHOR: 'Author',
  GUEST_USER: 'Guest user',
  USER_AGENT: 'User agent',
  LOCATION: 'Location',
  IP: 'IP'
}

const TYPO_CORRECTIONS_SUBMODULE = {
  ACH_BANK_TRANSFER: 'ACH Bank transfer',
  PRODUCT_ADDED_NOTIFICATION: 'Product _PRODUCT_ added successfully',
  PRODUCT_UPDATED_NOTIFICATION: 'Product _PRODUCT_ updated successfully',
  SPECIFIC_LOGISTIC_ORDER_ORDERED: 'Logistic order _NUMBER_ has been ordered',
  SPECIFIC_LOGISTIC_ORDER_UPDATED: 'Your logistic order number _NUMBER_ has updated',
  SPECIFIC_ORDER_ACCEPTED: 'You accepted the order number _NUMBER_',
  SPECIFIC_ORDER_REJECTED: 'You rejected the order number _NUMBER_'
}

const DYNAMIC_ADDED = {
  DAY1: 'Monday',
  DAY2: 'Tuesday',
  DAY3: 'Wednesday',
  DAY4: 'Thursday',
  DAY5: 'Friday',
  DAY6: 'Saturday',
  DAY7: 'Sunday',
  // OrderContext.placeCart shows t(toI18nKey(message)) for API errors; a non-JSON response reads "Invalid JSON response"
  INVALID_JSON_RESPONSE: "We couldn't confirm your order. Your cart and details are saved, please try again.",
  // names the API itself puts on the bill (api-core CartHelper and the order builders call
  // $translator->trans(KEY, fallback)). Without a dictionary entry they arrive as the bare key; the web
  // looks them up in labelFromApi, which t() cannot catalog by itself (the key is not a literal there).
  DELIVERY_TAX: 'Delivery tax',
  DESCRIPTION_DELIVERY_TAX: 'Delivery tax',
  GENERAL_TAX: 'Tax',
  GENERAL_SERVICE_FEE: 'Service fee',
  PLATFORM_FEE: 'Platform fee',
  MINIMUM_ORDER_DELIVERY_FEE_DISCOUNT_NAME: 'Minimum order delivery fee discount',
  DISCOUNT_BY_CART_GROUP_NAME_VALUE: 'Discount by cart group'
}

function walk (dir, out) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    if (full.includes('node_modules')) continue
    const st = fs.statSync(full)
    if (st.isDirectory()) walk(full, out)
    else if (exts.has(path.extname(full))) out.push(full)
  }
  return out
}

function readString (src, i) {
  const q = src[i]
  if (q !== '\'' && q !== '"' && q !== '`') return null
  let out = ''
  let j = i + 1
  while (j < src.length) {
    const c = src[j]
    if (c === '\\') { out += src[j + 1]; j += 2; continue }
    if (c === q) return { value: out, end: j + 1 }
    out += c; j++
  }
  return null
}

const skipWs = (src, i) => { while (i < src.length && /\s/.test(src[i])) i++; return i }

// a t(<not a literal>) call builds its key at run time, so the catalog, verify and the
// sync never see it, and an untranslated API name (t(tax.name), "DELIVERY_TAX") reaches the screen
// as a raw key. Names that come from the API go through labelFromApi (src/ui/utils/labelFromApi.js);
// any other t(<not a literal>) must be listed, with its reason, in i18n/dynamic-t-calls.json.
function findNonLiteralTCalls (src) {
  const found = []
  const re = /\bt(?:\s*\?\.\s*)?\(/g // t( and the optional call t?.(
  let m
  while ((m = re.exec(src))) {
    const lineStart = src.lastIndexOf('\n', m.index) + 1
    if (/^\s*(\/\/|\*|\/\*)/.test(src.slice(lineStart, m.index))) continue // a comment, not a call
    const i = skipWs(src, m.index + m[0].length)
    if (src[i] === ')') continue // t() in prose
    const str = readString(src, i)
    if (str && src[i] !== '`' && src[skipWs(src, str.end)] !== '+') continue
    if (str && src[i] === '`' && !str.value.includes('${')) continue
    found.push({ line: src.slice(0, m.index).split('\n').length, text: src.slice(i, i + 60).split('\n')[0] })
  }
  return found
}

/**
 * @param {Array<{file:string,line:number,text:string}>} calls what findNonLiteralTCalls found, per file
 * @param {Record<string,{count:number,reason:string}>} allowed i18n/dynamic-t-calls.json
 * @returns {string[]} one error per file that has more non-literal t() calls than it is allowed
 */
function checkNonLiteralTCalls (calls, allowed) {
  const byFile = new Map()
  for (const c of calls) byFile.set(c.file, [...(byFile.get(c.file) || []), c])
  const errors = []
  for (const [file, list] of byFile) {
    const entry = allowed[file]
    if (entry && entry.reason && list.length <= entry.count) continue
    const where = list.map(c => `${c.line}: t(${c.text}`).join('; ')
    errors.push(
      `non-literal t() in ${file}: ${list.length} found, ${entry ? entry.count : 0} listed (${where}). ` +
      'Show API names with labelFromApi(t, name) from src/ui/utils/labelFromApi.js; if a key really is built at run time, list the file with a reason in i18n/dynamic-t-calls.json.'
    )
  }
  return errors
}

function readFallback (src, commaIdx) {
  const i = skipWs(src, commaIdx + 1)
  const direct = readString(src, i)
  if (direct) return direct.value
  const close = src.indexOf(')', commaIdx)
  if (close === -1) return null
  const orIdx = src.indexOf('||', i)
  if (orIdx === -1 || orIdx > close) return null
  const afterOr = readString(src, skipWs(src, orIdx + 2))
  return afterOr ? afterOr.value : null
}

function bestValue (key, e) {
  if (e.values.size) {
    let best = null
    let bestScore = -1
    for (const [v, c] of e.values) {
      const score = c.app * 1000 + c.app + c.sub
      if (score > bestScore) { bestScore = score; best = v }
    }
    return best
  }
  if (FALLBACK_OVERRIDES[key] != null) return FALLBACK_OVERRIDES[key]
  return ''
}

/**
 * @returns {{ rows: Array<{key:string,value:string,source:string,note:string,conflict:boolean}>, stats: object }}
 */
function scanKeys () {
  const files = walk(ROOT, [])
  const re = /\bt(?:\s*\?\.\s*)?\(/g // t( and the optional call t?.(
  const keys = new Map()
  let dynamicSkipped = 0
  let totalCalls = 0
  const nonLiteral = []

  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8')
    const source = file.includes(SUBMODULE) ? 'submodule' : 'app'
    // the submodule is not ours to change here; tests call t() with whatever they need
    if (source === 'app' && !/(__tests__|\.test\.|\.spec\.)/.test(file)) {
      for (const c of findNonLiteralTCalls(src)) nonLiteral.push({ file: file.split(path.sep).join('/'), ...c })
    }
    let m
    while ((m = re.exec(src))) {
      const i = skipWs(src, m.index + m[0].length)
      const keyStr = readString(src, i)
      if (!keyStr) continue
      const key = keyStr.value
      if (!/^[A-Z0-9_]+$/.test(key)) continue
      const j = skipWs(src, keyStr.end)
      if (src[j] === '+') { dynamicSkipped++; continue }
      totalCalls++
      if (!keys.has(key)) {
        keys.set(key, { values: new Map(), inApp: false, inSub: false, noFb: 0, runtimeVar: 0 })
      }
      const e = keys.get(key)
      if (source === 'app') e.inApp = true
      else e.inSub = true
      if (src[j] === ',') {
        const fbValue = readFallback(src, j)
        if (fbValue) {
          const cur = e.values.get(fbValue) || { app: 0, sub: 0 }
          cur[source === 'app' ? 'app' : 'sub']++
          e.values.set(fbValue, cur)
        } else {
          e.runtimeVar = (e.runtimeVar || 0) + 1
        }
      } else {
        e.noFb++
      }
    }
  }

  const rows = []
  for (const [key, e] of keys) {
    const source = e.inApp && e.inSub ? 'both' : (e.inApp ? 'app' : 'submodule')
    let value = bestValue(key, e)
    let note = ''
    if (e.noFb > 0 && !e.values.size) note = 'no_fallback_in_code:value_supplied'
    if (!value && e.runtimeVar > 0) note = 'runtime_variable_fallback:no_static_value'
    if (TYPO_CORRECTIONS_SUBMODULE[key] != null) {
      value = TYPO_CORRECTIONS_SUBMODULE[key]
      note = 'typo_fixed_in_db_only:submodule_code_needs_fix'
    }
    rows.push({ key, value, source, note, conflict: e.values.size > 1 })
  }

  for (const [key, value] of Object.entries(DYNAMIC_ADDED)) {
    if (!keys.has(key)) {
      rows.push({ key, value, source: 'app', note: 'DYNAMIC_KEY_added', conflict: false })
    }
  }

  rows.sort((a, b) => a.key.localeCompare(b.key))

  return {
    rows,
    keys,
    filesScanned: files.length,
    totalCalls,
    dynamicSkipped,
    nonLiteral
  }
}

module.exports = {
  scanKeys,
  findNonLiteralTCalls,
  checkNonLiteralTCalls,
  FALLBACK_OVERRIDES,
  TYPO_CORRECTIONS_SUBMODULE,
  DYNAMIC_ADDED
}
