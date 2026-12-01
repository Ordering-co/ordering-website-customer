// The tab's sessionStorage, or null when there is none to use: reading `window.sessionStorage` throws a SecurityError in
// an opaque origin (a document set with page.setContent, a sandboxed iframe) or when the browser blocks storage
const getStorage = () => {
  try {
    return window.sessionStorage || null
  } catch (error) {
    return null
  }
}

const readFlag = (storage, key) => {
  try {
    return JSON.parse(storage.getItem(key) || 'false')
  } catch (error) {
    return false
  }
}

const writeFlag = (storage, key, value) => {
  try {
    storage.setItem(key, value)
    return true
  } catch (error) {
    return false
  }
}

// Set when this page has asked for a reload. Until the browser unloads it, any other chunk that fails (a second
// loader call, a hover preload, a sibling) waits for the reload instead of throwing: an error thrown then would
// crash the page being replaced and be reported for nothing . The reloaded page starts with it false.
let reloadPending = false

export const lazyRetry = function (componentImport) {
  // Key the "already retried" flag per chunk. A single shared flag let a
  // successful chunk reset the flag for a different, permanently-missing chunk
  // (stale reference after a deploy) — so that chunk's retry kept seeing
  // hasRefreshed=false and reloaded the page on every attempt (infinite loop).
  // componentImport.toString() is stable per build and unique per import path.
  const storageKey = `retry-lazy-refreshed:${componentImport.toString()}`
  return new Promise((resolve, reject) => {
    // without sessionStorage the lazy load still works, only the one persistent retry is lost
    const storage = typeof window === 'undefined' ? null : getStorage()
    const hasRefreshed = storage ? readFlag(storage, storageKey) : false
    componentImport().then((component) => {
      if (typeof window === 'undefined') return resolve(component)
      if (storage) writeFlag(storage, storageKey, 'false')
      resolve(component)
    }).catch((error) => {
      // the page is gone (a test environment torn down while a chunk was still loading): nothing to retry or to render
      if (typeof window === 'undefined') return
      // the page is already going away: never settle, so nothing renders or reports an error before the unload
      if (reloadPending) return
      // offline the reload would only show the browser's offline page and drop what is on screen: the error is the answer
      if (window.navigator?.onLine === false) return reject(error)
      // the reload needs its flag to persist: without it the page would reload forever, so the error is the answer
      if (!hasRefreshed && storage && writeFlag(storage, storageKey, 'true')) {
        reloadPending = true
        return window.location.reload()
      }
      reject(error)
    })
  })
}
