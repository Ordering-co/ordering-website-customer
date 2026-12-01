import { describe, expect, it } from 'vitest'
import { reviewAuthor, reviewAuthorFromName } from '../reviewAuthor'

describe('reviewAuthor: only "Name L." leaves', () => {
  it.each([
    [{ name: 'Laura', lastname: 'Smithwick' }, 'Laura S.'],
    [{ name: 'Laura', lastname: '' }, 'Laura'],
    [{ name: 'Laura', lastname: null }, 'Laura'],
    [{ name: 'Laura Smith', lastname: null }, 'Laura S.'],
    [{ name: '  mauricio ', lastname: 'ñandú' }, 'mauricio Ñ.'],
    [{ name: '', lastname: 'Smith' }, ''],
    [null, '']
  ])('%j → "%s"', (user, expected) => {
    expect(reviewAuthor(user)).toBe(expected)
  })

  it('a full name is reduced the same way', () => {
    expect(reviewAuthorFromName('Laura Smith')).toBe('Laura S.')
    expect(reviewAuthorFromName('Mary Ann Smith')).toBe('Mary Ann S.')
    expect(reviewAuthorFromName('Laura')).toBe('Laura')
    expect(reviewAuthorFromName('')).toBe('')
  })
})
