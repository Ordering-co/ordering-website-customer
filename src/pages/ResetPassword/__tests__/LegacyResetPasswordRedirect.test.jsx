import React from 'react'
import { describe, expect, it } from 'vitest'
import { Route, Switch, useLocation } from 'react-router-dom'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { LegacyResetPasswordRedirect } from '../LegacyResetPasswordRedirect'

const CurrentLocation = () => {
  const { pathname, search } = useLocation()
  return <div data-testid='location' data-pathname={pathname} data-search={search} />
}

const renderAt = (entry) => renderWithProviders(
  <Switch>
    <Route exact path='/reset_password'>
      <LegacyResetPasswordRedirect />
    </Route>
    <Route path='*'>
      <CurrentLocation />
    </Route>
  </Switch>,
  { initialEntries: [entry] }
)

describe('LegacyResetPasswordRedirect', () => {
  it('sends the legacy email link to /password/reset keeping code and random', () => {
    const { getByTestId } = renderAt('/reset_password?code=eb90609e&random=0b843940')

    const location = getByTestId('location')
    expect(location).toHaveAttribute('data-pathname', '/password/reset')
    expect(location).toHaveAttribute('data-search', '?code=eb90609e&random=0b843940')
  })

  it('redirects without a query string', () => {
    const { getByTestId } = renderAt('/reset_password')

    const location = getByTestId('location')
    expect(location).toHaveAttribute('data-pathname', '/password/reset')
    expect(location).toHaveAttribute('data-search', '')
  })
})
