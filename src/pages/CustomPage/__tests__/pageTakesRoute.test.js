import { describe, expect, it } from 'vitest'
import { TAKEOVER_SECTION_TYPES, pageTakesRoute } from '../pageTakesRoute'

// implementation notes hotfix: a Pages page replaces the fixed page of /locations, /catering, /contact, /our-story or /franchising only with a visible section of the new types
const section = (type, extra = {}) => ({ id: type, type, order: 0, visible: true, settings: {}, text: {}, ...extra })

describe('pageTakesRoute', () => {
  it.each(['store_finder', 'store_card', 'catering_menu', 'call_store', 'brand_numbers', 'timeline', 'steps'])('takes the route with a visible %s', (type) => {
    expect(TAKEOVER_SECTION_TYPES).toContain(type)
    expect(pageTakesRoute({ sections: [section('rich_text'), section(type)] })).toBe(true)
  })

  it('does not with the older sections only (rich_text, order_cta, form, faq, hidden new ones)', () => {
    expect(pageTakesRoute({ sections: [section('rich_text'), section('order_cta'), section('form'), section('faq')] })).toBe(false)
    expect(pageTakesRoute({ sections: [section('rich_text'), section('store_finder', { visible: false })] })).toBe(false)
  })

  it('does not without a page or without sections', () => {
    expect([null, undefined, {}, { sections: null }, { sections: [] }].map(pageTakesRoute)).toEqual([false, false, false, false, false])
  })
})
