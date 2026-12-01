// Privacy of a reviewer: "Laura Smith" is shown as "Laura S."; nothing else of the person is kept.
// Pure (no React, no window): the store page and the Worker's landing reads share it.

const initialOf = (text) => Array.from(String(text || '').trim())[0]?.toUpperCase() || ''

/** "Laura Smith" → "Laura S."; "Laura" → "Laura"; '' when there is no name (never a made-up one). */
export const reviewAuthorFromName = (fullName) => {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return ''
  return parts.length > 1 ? `${parts.slice(0, -1).join(' ')} ${initialOf(parts[parts.length - 1])}.` : parts[0]
}

/** A reviewer `{ name, lastname }` (the API's `user`) → "Laura S."; a full name in `name` is reduced too. */
export const reviewAuthor = (user) => {
  const name = String(user?.name || '').trim()
  const initial = initialOf(user?.lastname)
  if (!name) return ''
  return initial ? `${name} ${initial}.` : reviewAuthorFromName(name)
}
