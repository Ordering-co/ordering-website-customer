import { describe, expect, it } from 'vitest'
import { getFaqItems } from '../faqItems'
import { textLinks } from '~ui/src/components/Faq/textLinks'
import { business } from './landingFixtures'

const t = (_key, fallback) => fallback

const store = {
  mode: 'single_store',
  name: 'Casa Lupita',
  menuPath: '/order',
  t,
  language: 'en',
  business,
  featured: [{ name: 'BIRRIA TACOS' }, { name: 'Horchata' }],
  services: { delivery: { enabled: true, time: 30 }, pickup: { enabled: true, time: null }, eatin: { enabled: false } },
  menu: [{ id: 3, name: 'TACOS 麵', count: 4, dishes: [] }, { id: 4, name: 'Sides', count: 2, dishes: [] }],
  hoursRows: [{ days: 'every day', hours: '07:00 – 21:00' }]
}
const questions = (items) => items.map((item) => item.question)

describe('getFaqItems: one store', () => {
  it('six questions from the store\'s own data, with the way to the menu, the map and the phone', () => {
    const items = getFaqItems(store)
    expect(questions(items)).toEqual([
      'What does Casa Lupita serve?',
      'Which dishes should I try at Casa Lupita?',
      'Does Casa Lupita offer delivery or pickup?',
      'Where is Casa Lupita located?',
      'What are the opening hours of Casa Lupita?',
      'How do I order online from Casa Lupita?'
    ])
    expect(items[0].answer).toBe('The menu includes Tacos and Sides.')
    expect(items[1].answer).toBe('Dishes to try include Birria tacos and Horchata.')
    expect(items[2].answer).toBe('Ways to order: Delivery (about 30 min) and Pickup. Enter your address when you order to check that delivery reaches you.')
    expect(items[3].links[0].href).toBe('https://www.google.com/maps/dir/?api=1&destination=30.09,-95.62')
    expect(items[4].answer).toBe('In the restaurant’s local time: Every day: 07:00 – 21:00.')
    expect(items[5].links.map((link) => link.href)).toEqual(['/order', 'tel:2815550142'])
    expect(JSON.stringify(items)).not.toMatch(/_\w+_|undefined|null/)
  })

  it('a question without its data is left out, never half written', () => {
    const items = getFaqItems({ ...store, featured: [], menu: null, services: { delivery: { enabled: false }, pickup: { enabled: false }, eatin: { enabled: false } }, hoursRows: [], business: { name: 'Casa Lupita' } })
    expect(questions(items)).toEqual(['How do I order online from Casa Lupita?'])
    expect(getFaqItems({ ...store, business: null })).toEqual([])
  })

  it('a store that only serves at its tables is not asked about delivery', () => {
    const items = getFaqItems({ ...store, services: { delivery: { enabled: false }, pickup: { enabled: false }, eatin: { enabled: true } } })
    expect(questions(items)).toContain('How can I order from Casa Lupita?')
    expect(questions(items)).not.toContain('Does Casa Lupita offer delivery or pickup?')
  })

  it('the owner\'s questions replace the defaults, all of them, without the incomplete ones; none: the defaults', () => {
    const own = Array.from({ length: 8 }, (_, order) => ({ order, question: `Q${order}`, answer: `A${order}` }))
    expect(questions(getFaqItems(store, own))).toHaveLength(8)
    expect(getFaqItems({ ...store, business: null }, [{ question: ' Cater? ', answer: ' Yes. ' }, { question: 'Empty', answer: ' ' }]))
      .toEqual([{ question: 'Cater?', answer: 'Yes.' }])
    for (const empty of [undefined, null, [], [{ question: 'x' }]]) expect(getFaqItems(store, empty)).toHaveLength(6)
  })
})

describe('getFaqItems: franchise and marketplace', () => {
  it('a franchise tells its locations and says hours and ways vary', () => {
    const items = getFaqItems({ ...store, mode: 'franchise', name: 'Taco Group', locationsHref: '#landing-locations', stores: [{ name: 'Downtown', address: '1 Main St' }, { name: 'Tomball', address: '2 Oak Rd' }] })
    expect(items.find((item) => item.question.startsWith('Where')).answer).toBe('Taco Group has 2 locations: Downtown, 1 Main St; Tomball, 2 Oak Rd.')
    expect(items.find((item) => item.question.startsWith('What are the opening hours')).answer).toMatch(/vary by location/)
    expect(items.find((item) => item.question.startsWith('Does')).answer).toMatch(/can vary by location\.$/)
    expect(items.find((item) => item.question.startsWith('How do I order')).links).toEqual([{ label: 'Order now', href: '/order' }])
  })

  it('a marketplace: only what the site and the project say', () => {
    const market = { mode: 'marketplace', name: 'Eats', menuPath: '/order', t, language: 'en', description: '', orderTypes: [1, 2], appStores: [], partnerHref: null }
    expect(questions(getFaqItems(market))).toEqual(['How do I order on Eats?', 'How can I get my order?', 'Which stores can I order from?'])
    const full = getFaqItems({ ...market, description: 'Food near you.', appStores: [{ label: 'App Store', href: 'https://apps.apple.com/app/id1234567' }], partnerHref: '/signup_business' })
    expect(full).toHaveLength(6)
    expect(full[0]).toMatchObject({ question: 'What is Eats?', answer: 'Food near you.' })
    expect(getFaqItems({ ...market, name: '' })).toEqual([])
  })
})

describe('textLinks', () => {
  it('links full URLs and paths that start a word, without the punctuation that closes the sentence', () => {
    expect(textLinks('See /order. Or (/page/our-story), and https://x.test/a?b=1!')).toEqual([
      'See ', { href: '/order' }, '. Or (', { href: '/page/our-story' }, '), and ', { href: 'https://x.test/a?b=1' }, '!'
    ])
  })

  it('leaves the rest as text', () => {
    for (const text of ['Delivery and/or pickup, 24/7.', 'Suite 3/4 //evil.test javascript:alert(1)', '']) {
      expect(textLinks(text).filter((part) => typeof part !== 'string')).toEqual([])
    }
  })
})
