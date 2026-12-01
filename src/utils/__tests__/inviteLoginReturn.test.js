import { describe, expect, it } from 'vitest'
import { INVITE_AND_EARN_PATH, inviteLoginHandoff, inviteLoginLocation } from '../inviteLoginReturn'

describe('invite login return (QA 8.9)', () => {
  const home = inviteLoginLocation('/order')

  it('points a guest at the profile home and asks to come back to invite', () => {
    expect(home).toEqual({
      pathname: '/order',
      state: { openLoginReturn: '/profile/invite' }
    })
  })

  it('opens login for a guest, then returns once after auth', () => {
    expect(inviteLoginHandoff({ state: home.state, auth: false, pathname: '/order' })).toBe('login')
    expect(inviteLoginHandoff({ state: home.state, auth: true, pathname: '/order' })).toBe('return')
  })

  it('does not send someone already on invite away, signed in or not', () => {
    expect(inviteLoginHandoff({ state: home.state, auth: true, pathname: INVITE_AND_EARN_PATH })).toBe('stay')
    expect(inviteLoginHandoff({ state: home.state, auth: false, pathname: INVITE_AND_EARN_PATH })).toBe('stay')
  })

  it('ignores a home visit and a checkout `from` that is not this handoff', () => {
    expect(inviteLoginHandoff({ state: null, auth: false, pathname: '/' })).toBe('none')
    expect(inviteLoginHandoff({ state: { from: '/checkout/abc' }, auth: false, pathname: '/' })).toBe('none')
  })
})
