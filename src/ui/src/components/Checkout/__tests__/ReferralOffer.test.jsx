import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import { ReferralOffer } from '../ReferralOffer'

const { programRef } = vi.hoisted(() => ({
  programRef: {
    current: {
      loading: false,
      conditions: { status: 'active' },
      mine: { completed_orders_count: 0 }
    }
  }
}))

vi.mock('../../ReferralDiscovery/useReferralProgram', () => ({
  useReferralProgram: () => programRef.current,
  isReferralProgramActive: (conditions) => conditions?.status === 'active'
}))

vi.mock('~components/contexts/UtilsContext', () => ({
  useUtils: () => [{ parsePrice: (value) => `$${Number(value).toFixed(2)}` }]
}))

const offer = (props) => renderWithProviders(
  <ReferralOffer savedCode='72A510Fo' handleApplyReferralCode={vi.fn()} {...props} />
)

describe('ReferralOffer', () => {
  beforeEach(() => {
    programRef.current = {
      loading: false,
      conditions: { status: 'active' },
      mine: { completed_orders_count: 0 }
    }
  })

  it('keeps an applied code visible when the account has no completed order', () => {
    const view = offer({ savedCode: '72A510F0' })
    expect(view.queryByText("Have a friend's invite code?")).toBeNull()
    expect(view.getByText('Referral code for this order')).toBeTruthy()
    expect(view.getByText('72A510F0 will be used on this order.')).toBeTruthy()
    expect(view.getByText('Invited by a friend · Code 72A510F0')).toBeTruthy()
    expect(view.getByText('Applied')).toBeTruthy()
  })

  it('tells the invitee the discount is applied with its amount', () => {
    const view = offer({ savedCode: 'A9438345', referral: { applied: true, role: 'invitee', amount: 5 } })
    expect(view.getByText('Your $5.00 welcome gift is applied')).toBeTruthy()
    expect(view.getByText('Invited by a friend · Code A9438345')).toBeTruthy()
  })

  it('tells the invitee when the reward arrives with the completed order', () => {
    programRef.current = {
      ...programRef.current,
      conditions: { status: 'active', participants: { invitee: { reward_type: 'cash', value: 5 } } }
    }
    const view = offer({ savedCode: 'A9438345', referral: { applied: false, role: 'invitee' } })
    expect(view.getByText("You'll get $5.00 cashback when this order is completed")).toBeTruthy()
  })

  it('uses a neutral title when no amount is known', () => {
    const view = offer({ savedCode: 'A9438345' })
    expect(view.getByText('Referral code applied.')).toBeTruthy()
    expect(view.queryByText(/welcome gift is applied/i)).toBeNull()
  })

  it('does not claim the gift is applied when the code is below the minimum', () => {
    const view = offer({
      savedCode: 'A9438345',
      referral: { applied: false, role: 'invitee', amount: 5, notice: 'below_minimum' }
    })
    expect(view.getByText('Referral code applied.')).toBeTruthy()
    expect(view.queryByText(/welcome gift is applied/i)).toBeNull()
    expect(view.getByText('Invited by a friend · Code A9438345')).toBeTruthy()
  })

  it('does not claim the gift is applied for a truthy non-true applied flag', () => {
    const view = offer({ savedCode: 'A9438345', referral: { applied: 'false', role: 'invitee', amount: 5 } })
    expect(view.queryByText(/welcome gift is applied/i)).toBeNull()
  })

  it('asks for a code only when the account does not have one yet', () => {
    const view = offer({ savedCode: '' })
    expect(view.getByText("Have a friend's invite code?")).toBeTruthy()
    expect(view.getByText('Enter an invitation code shared by a friend')).toBeTruthy()
    expect(view.queryByText('Referral code for this order')).toBeNull()
  })

  it('does not render the code card after a completed order', () => {
    programRef.current = {
      ...programRef.current,
      mine: { completed_orders_count: 1 }
    }
    const view = offer()
    expect(view.queryByText("Have a friend's invite code?")).toBeNull()
    expect(view.queryByText('72A510Fo')).toBeNull()
  })

  it('keeps the card when the only history is not a completed order', () => {
    programRef.current = {
      ...programRef.current,
      mine: { completed_orders_count: 0 }
    }
    const view = offer()
    expect(view.getByText('Applied')).toBeTruthy()
  })
})
