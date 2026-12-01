import React from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '~/__tests__/helpers/testUtils'
import catalog from '../../../../../../i18n/translations.json'
import { ReferralProgramModal } from '../ReferralProgramModal'

const { programRef } = vi.hoisted(() => ({ programRef: { current: null } }))

vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ auth: true }]
}))

// Resolve keys the way a live project does: the catalog's English value wins over the fallback.
vi.mock('~components/contexts/LanguageContext', () => ({
  useLanguage: () => [{}, (key, fallback) => catalog[key]?.en ?? fallback]
}))

vi.mock('~components/contexts/UtilsContext', () => ({
  useUtils: () => [{ parsePrice: (value) => `$${Number(value).toFixed(2)}` }]
}))

vi.mock('~components/contexts/EventContext', () => ({
  useEvent: () => [{ emit: vi.fn() }]
}))

vi.mock('../useReferralProgram', () => ({
  useReferralProgram: () => programRef.current
}))

describe('ReferralProgramModal copy button ', () => {
  beforeEach(() => {
    programRef.current = {
      loading: false,
      conditions: { status: 'active', participants: { invitee: { value: 2, value_kind: 'fixed' }, inviter: { value: 2, value_kind: 'percentage' } } },
      mine: { code: 'ANA42', remaining_rewarded_invites: 3 }
    }
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) }
    })
  })

  it('reads "Copy code", never the raw _code_ placeholder, and names the code for screen readers', async () => {
    renderWithProviders(<ReferralProgramModal open onClose={() => {}} />)
    const button = await screen.findByRole('button', { name: 'Copy code (ANA42)' })
    expect(button.textContent).toBe('Copy code')
    expect(document.body.textContent).not.toContain('_code_')

    await act(async () => { fireEvent.click(button) })
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('ANA42')
    expect(button.textContent).toBe(catalog.REFERRAL_COPIED.en)
    expect(document.body.textContent).not.toContain('_code_')
  })
})
