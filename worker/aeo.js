// What a Full Website tells search engines and AI assistants in plain text (docs/SEO_METADATA.md): `/llms.txt` and the
// content signal of `/robots.txt`. Pure: no fetch, no window.
import { dayRanges } from './structuredData.js'

export const CONTENT_SIGNAL = 'Content-Signal: search=yes, ai-input=yes, ai-train=no'

/**
 * `robots` with the content signal in its `User-agent: *` group (a group of its own on top when it has none). Rules that
 * already declare a signal are left as they are.
 */
export const withContentSignal = (robots) => {
  if (/^\s*content-signal\s*:/im.test(robots)) return robots
  const everyone = /^[ \t]*user-agent[ \t]*:[ \t]*\*[ \t]*$/im
  return everyone.test(robots)
    ? robots.replace(everyone, (line) => `${line}\n${CONTENT_SIGNAL}`)
    : `User-agent: *\n${CONTENT_SIGNAL}\nAllow: /\n\n${robots}`
}

const MAX_STORES = 50
const MAX_SECTIONS = 20
const MAX_DISHES = 15
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

// one line: nothing in a store's text starts a heading or a list item of its own
const line = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '')
// a name inside `[…]`
const label = (value) => line(value).replace(/[[\]]/g, '')
const clock = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

const hoursOf = (schedule) => {
  if (!Array.isArray(schedule)) return []
  // the schedule starts on Sunday
  const ranges = DAYS.map((_day, index) => dayRanges(schedule, (index + 1) % 7))
  if (!ranges.some((list) => list.length)) return []
  return DAYS.map((day, index) => `- ${day}: ${ranges[index].map(({ from, to }) => `${clock(from)}-${clock(to)}`).join(', ') || 'Closed'}`)
}

const waysOf = (services) => [
  services?.delivery?.enabled && 'delivery',
  services?.pickup?.enabled && 'pickup',
  services?.eatin?.enabled && 'eat in'
].filter(Boolean)

const block = (title, lines) => (lines.length ? [`## ${title}`, '', ...lines, ''] : [])

/**
 * `/llms.txt` (llmstxt.org): the site's name and description, how to order, where and when, the menu and the owner's
 * questions. `data`: fetchLandingData's answer. Only public store data; headings in English, the rest as the store wrote it.
 */
export const buildLlmsTxt = ({ origin, name, description, data }) => {
  const { mode, business, services, menu, franchiseBusinesses, navigation } = data
  const title = line(name) || line(business?.name) || new URL(origin).hostname
  const ways = waysOf(services)
  const stores = mode === 'franchise' ? (franchiseBusinesses || []).filter((store) => line(store?.name)).slice(0, MAX_STORES) : []
  const facts = mode === 'single_store'
    ? [
        line(business?.address) && `- Address: ${line(business.address)}`,
        line(business?.phone || business?.cellphone) && `- Phone: ${line(business.phone || business.cellphone)}`
      ].filter(Boolean)
    : []
  const sections = (Array.isArray(menu) ? menu : []).slice(0, MAX_SECTIONS).map((category) => {
    const dishes = (category.dishes || []).map((dish) => line(dish?.name)).filter(Boolean)
    if (!line(category.name) || !dishes.length) return null
    return `- ${line(category.name)}: ${dishes.slice(0, MAX_DISHES).join(', ')}${dishes.length > MAX_DISHES ? ', and more' : ''}`
  }).filter(Boolean)
  const questions = (Array.isArray(navigation?.faq) ? navigation.faq : [])
    .filter((item) => line(item?.question) && line(item?.answer))
    .flatMap((item) => [`### ${line(item.question)}`, '', line(item.answer), ''])

  return [
    `# ${title}`,
    '',
    ...(line(description) ? [`> ${line(description)}`, ''] : []),
    ...block(mode === 'marketplace' ? 'Order online' : 'Order online from this restaurant', [
      `- [${mode === 'marketplace' ? 'Stores and online ordering' : 'Menu and online ordering'}](${origin}/order)${ways.length ? `: ${ways.join(', ')}` : ''}`,
      `- [Home page](${origin}/)`
    ]),
    ...block('Visit', facts),
    ...block('Opening hours (restaurant local time)', mode === 'single_store' ? hoursOf(business?.schedule) : []),
    ...block('Locations', stores.map((store) => {
      const slug = line(store.slug)
      const where = [line(store.address), line(store.phone)].filter(Boolean).join(', ')
      return `- ${slug ? `[${label(store.name)}](${origin}/${encodeURIComponent(slug)})` : label(store.name)}${where ? `: ${where}` : ''}`
    })),
    ...block(mode === 'franchise' && business?.name ? `Menu (${line(business.name)})` : 'Menu', sections),
    ...(questions.length ? ['## Questions and answers', '', ...questions] : [])
  ].join('\n').replace(/\n+$/, '\n')
}
