import React from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import { REFERRAL_HOME_BANNER_CLOSED_KEY, REFERRAL_MODAL_EVENT } from '../referralSignals'
import { ReferralHomeAnimatedBanner } from '../ReferralHomeAnimatedBanner'

const { sessionRef, programRef } = vi.hoisted(() => ({
  sessionRef: { current: [{ auth: false }] },
  programRef: {
    current: {
      loading: false,
      conditions: { status: 'active', participants: { invitee: { value: 2, value_kind: 'fixed' }, inviter: { value: 2, value_kind: 'percentage' } } },
      mine: null
    }
  }
}))

vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => sessionRef.current
}))

vi.mock('~components/contexts/LanguageContext', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback]
}))

vi.mock('../useReferralProgram', () => ({
  useReferralProgram: () => programRef.current,
  isReferralProgramActive: (conditions) => conditions?.status === 'active'
}))

const active = () => {
  programRef.current = {
    loading: false,
    conditions: { status: 'active', participants: { invitee: { value: 2, value_kind: 'fixed' }, inviter: { value: 2, value_kind: 'percentage' } } },
    mine: { invitees: [] }
  }
  sessionRef.current = [{ auth: false }]
}

describe('ReferralHomeAnimatedBanner', () => {
  beforeEach(() => {
    window.localStorage.clear()
    active()
  })

  it('renders when the program is active and stays hidden when it is not', () => {
    const view = renderWithProviders(<ReferralHomeAnimatedBanner />)
    expect(view.getByRole('button', { name: 'Use invite code' })).toBeTruthy()

    view.unmount()
    programRef.current = { ...programRef.current, conditions: { status: 'draft' } }
    const hidden = renderWithProviders(<ReferralHomeAnimatedBanner />)
    expect(hidden.queryByRole('button', { name: 'Use invite code' })).toBeNull()
  })

  it('opens the referral program from the invite control', () => {
    const opened = vi.fn()
    window.addEventListener(REFERRAL_MODAL_EVENT, opened)
    const { getByRole } = renderWithProviders(<ReferralHomeAnimatedBanner />)
    fireEvent.click(getByRole('button', { name: 'Use invite code' }))
    expect(opened).toHaveBeenCalledOnce()
    window.removeEventListener(REFERRAL_MODAL_EVENT, opened)
  })

  it('keeps the banner closed after it unmounts', () => {
    const first = renderWithProviders(<ReferralHomeAnimatedBanner />)
    fireEvent.click(first.getByRole('button', { name: 'Close' }))
    expect(first.queryByRole('button', { name: 'Use invite code' })).toBeNull()
    expect(window.localStorage.getItem(REFERRAL_HOME_BANNER_CLOSED_KEY)).toBe('1')
    first.unmount()

    const again = renderWithProviders(<ReferralHomeAnimatedBanner />)
    expect(again.queryByRole('button', { name: 'Use invite code' })).toBeNull()
  })
})
