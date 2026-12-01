import { describe, expect, it, vi } from 'vitest'

// the real helpers: the global mock of ~ui/utils only stubs the ones the screens use
vi.unmock('~ui/utils')

// `translateKey` is `getTraduction` with the `t` the caller already has: no hook, so a render that translates a variable
// number of messages (the alert of a refused photo, a list of errors) keeps the order of its hooks
describe('translateKey', () => {
  const t = (key, fallback) => `${key}|${fallback}`

  it('aliases the add-to-cart API\'s raw "no menus" text and its key to the clear message', async () => {
    const { translateKey } = await import('../index')
    expect(translateKey(t, 'Error adding product, no menus')).toMatch(/^ERROR_ADD_PRODUCT_NOT_MENUS\|There is no menu available/)
    expect(translateKey(t, 'ERROR_ADD_PRODUCT_NOT_MENUS')).toMatch(/^ERROR_ADD_PRODUCT_NOT_MENUS\|There is no menu available/)
  })

  it('translates a known key with its fallback, a key of the API from its words, and any other text from itself', async () => {
    const { translateKey } = await import('../index')
    expect(translateKey(t, 'ERROR_INVALID_COUPON')).toBe('ERROR_INVALID_COUPON|The coupon doesn\'t exist')
    expect(translateKey(t, 'SOME_API_ERROR')).toBe('SOME_API_ERROR|Some api error')
    expect(translateKey(t, 'It is not a photo')).toBe('IT_IS_NOT_A_PHOTO|It is not a photo')
    expect(translateKey(t, undefined)).toBeNull()
  })
})
