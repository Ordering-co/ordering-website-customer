// The links an answer writes in its plain text ("URLs or paths in the text, no markup"): a full http(s) URL,
// or a path of the site that starts a word ("See /order."). "and/or" and "24/7" are not paths, and the punctuation that
// closes a sentence is not part of either.
const LINK = /(https?:\/\/[^\s<>"]+|(?<![^\s(])\/[a-z][\w-]*(?:\/[\w-]+)*(?:[?#][^\s<>"]*)?)/gi
const TRAILING = /[.,;:!?)\]]+$/

/** `text` cut into its parts: strings, and `{ href }` for each link. */
export const textLinks = (text) => {
  const parts = []
  let from = 0
  for (const match of String(text).matchAll(LINK)) {
    const href = match[0].replace(TRAILING, '')
    if (match.index > from) parts.push(String(text).slice(from, match.index))
    parts.push({ href })
    from = match.index + href.length
  }
  if (from < String(text).length) parts.push(String(text).slice(from))
  return parts
}
