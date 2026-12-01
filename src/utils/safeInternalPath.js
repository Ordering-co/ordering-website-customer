// The page of this site that a link may take the customer back to (`?volver=` of the sign-in page, the way back from a verification).
// It takes what a router hands over (`location.state.from` is a location object `{ pathname, search, hash }`) or a plain string, and
// answers the path as a string, or null when it is not one this site should follow: anything that does not start with `/`, `//` (the
// address of another site), a backslash (browsers read `/\evil.example` as `//evil.example`), a control character (a tab or a newline
// inside `/<tab>/evil.example` is dropped by the browser and leaves `//evil.example`) and the verification page itself (sending the
// customer back to it would be a loop), each also once decoded (`%5C`, `%2F`, `%76erify`).
const VERIFY_PAGE = /^\/verify(?:[/?#]|$)/i

const pathOf = (value) => {
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object' || typeof value.pathname !== 'string') return null
  const part = (text) => (typeof text === 'string' ? text : '')
  return `${value.pathname}${part(value.search)}${part(value.hash)}`
}

// the checks a path must pass, as it is written
const isInternal = (path) => {
  if (!path.startsWith('/') || path.startsWith('//')) return false
  // eslint-disable-next-line no-control-regex
  if (path.includes('\\') || /[\u0000-\u001f\u007f]/.test(path)) return false
  return !VERIFY_PAGE.test(path)
}

// ...and as the router and the browser read it once decoded (`/%5Cevil.example` is `/\evil.example`, `/%76erify` is `/verify`);
// a path that does not decode is not one to follow
const decoded = (path) => {
  try {
    return decodeURIComponent(path)
  } catch {
    return null
  }
}

export const safeInternalPath = (value) => {
  const path = pathOf(value)
  if (!path || !isInternal(path)) return null
  const plain = decoded(path)
  return plain !== null && isInternal(plain) ? path : null
}
