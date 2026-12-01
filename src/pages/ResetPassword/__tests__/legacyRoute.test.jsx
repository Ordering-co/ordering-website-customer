import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Route, Switch } from 'react-router-dom'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { LegacyResetPasswordRedirect } from '../LegacyResetPasswordRedirect'
import { ResetPassword } from '../index'

// The routes of src/App.js for the two addresses of the email link : the legacy `/reset_password` goes to
// `/password/reset` and the page reads the code and the random the legacy link carried.

vi.mock('../../../components/HelmetTags', () => ({ HelmetTags: () => null }))
vi.mock('~ui/src/components/ResetPassword', () => ({
  ResetPassword: ({ code, random }) => <div data-testid='reset-password-ui' data-code={code ?? ''} data-random={random ?? ''} />
}))

const renderAt = (entry) => renderWithProviders(
  <Switch>
    <Route exact path='/password/reset'><ResetPassword /></Route>
    <Route exact path='/reset_password'><LegacyResetPasswordRedirect /></Route>
  </Switch>,
  { initialEntries: [entry] }
)

describe('the two addresses of the reset link', () => {
  it('the legacy link ends in the new page with its code and random', () => {
    const { getByTestId } = renderAt('/reset_password?code=eb90609e&random=0b843940')
    expect(getByTestId('reset-password-ui')).toHaveAttribute('data-code', 'eb90609e')
    expect(getByTestId('reset-password-ui')).toHaveAttribute('data-random', '0b843940')
  })

  it('the new link says the same', () => {
    const { getByTestId } = renderAt('/password/reset?code=eb90609e&random=0b843940')
    expect(getByTestId('reset-password-ui')).toHaveAttribute('data-code', 'eb90609e')
    expect(getByTestId('reset-password-ui')).toHaveAttribute('data-random', '0b843940')
  })

  it('reads them by name, whatever the order and whatever else the address carries', () => {
    const { getByTestId } = renderAt('/reset_password?utm_source=mail&random=0b843940&code=eb90609e')
    expect(getByTestId('reset-password-ui')).toHaveAttribute('data-code', 'eb90609e')
    expect(getByTestId('reset-password-ui')).toHaveAttribute('data-random', '0b843940')
  })

  it('an address without them reaches the page with neither', () => {
    const { getByTestId } = renderAt('/reset_password')
    expect(getByTestId('reset-password-ui')).toHaveAttribute('data-code', '')
    expect(getByTestId('reset-password-ui')).toHaveAttribute('data-random', '')
  })
})
