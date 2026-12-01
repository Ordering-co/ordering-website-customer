import React from 'react'

/* The search of the help center runs in the browser, over the three topics: their names and the text of their pages. */

// One character out for each one in, so an index of the folded text is an index of the original: no capitals, no accents
export const fold = (text) => {
  const source = String(text)
  let out = ''
  for (let i = 0; i < source.length; i++) {
    const base = source[i].normalize('NFD').replace(/[̀-ͯ]/g, '')
    out += (base[0] || source[i]).toLowerCase()[0]
  }
  return out
}

/** The text of a page's (already cleaned) HTML, in one line. */
export const plainText = (html) => {
  if (!html || typeof window === 'undefined' || !window.DOMParser) return ''
  return (new window.DOMParser().parseFromString(String(html), 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim()
}

/** What the customer typed, when it is enough to search (two characters). */
export const searchQuery = (typed) => (typed.trim().length >= 2 ? typed.trim() : null)

/**
 * The topics that name or say the query: `{ topic, name, text }` each, `text` being the plain text of its page ('' while
 * it is not loaded). `pages` is `{ [topicId]: html }`.
 */
export const findTopics = (topics, names, pages, query) => {
  const needle = fold(query)
  return topics.flatMap((topic) => {
    const name = names[topic.id]
    const text = plainText(pages[topic.id])
    return fold(name).includes(needle) || fold(text).includes(needle) ? [{ topic, name, text }] : []
  })
}

/** A piece of `text` around the first match, with an ellipsis where it was cut. */
export const excerpt = (text, query) => {
  const at = fold(text).indexOf(fold(query))
  let start = at < 0 ? 0 : Math.max(0, at - 50)
  if (start > 0) {
    const space = text.indexOf(' ', start)
    if (space >= 0 && space < at) start = space + 1
  }
  const end = Math.min(text.length, start + 140)
  return `${start > 0 ? '… ' : ''}${text.slice(start, end).trim()}${end < text.length ? ' …' : ''}`
}

/** `text` with each match of `query` in a `<mark>` (as nodes: nothing of the page goes in as HTML). */
export const Highlight = ({ text, query }) => {
  const needle = fold(query)
  const folded = fold(text)
  if (!needle) return <>{text}</>
  const parts = []
  let from = 0
  let at
  while ((at = folded.indexOf(needle, from)) >= 0) {
    if (at > from) parts.push(text.slice(from, at))
    parts.push(<mark key={at}>{text.slice(at, at + needle.length)}</mark>)
    from = at + needle.length
  }
  parts.push(text.slice(from))
  return <>{parts}</>
}
