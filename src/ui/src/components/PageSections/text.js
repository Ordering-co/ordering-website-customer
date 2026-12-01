/** The text of a section (`text`, a map of plain strings), each key trimmed; '' when it has none. */
export const sectionText = (section) => {
  const text = section?.text && typeof section.text === 'object' ? section.text : {}
  const read = (key) => (typeof text[key] === 'string' ? text[key].trim() : '')
  return { title: read('title'), body: read('body'), label: read('label'), html: typeof text.html === 'string' ? text.html : '' }
}

/** Whether `value` is an `http(s)` URL: the only image sources a section paints. */
export const isHttpUrl = (value) => typeof value === 'string' && /^https?:\/\/\S+$/i.test(value.trim())
