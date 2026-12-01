import React from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Switch } from 'react-router-dom'
import { PartnerSignupRoute } from '../index'

const visit = (url, { kind, configs, loading = false }) => render(
  <MemoryRouter initialEntries={[url]}>
    <Switch>
      <Route exact path='/signup_business'>
        <PartnerSignupRoute kind={kind} configs={configs} loading={loading} redirectTo='/'>
          <div>signup-form</div>
        </PartnerSignupRoute>
      </Route>
      <Route exact path='/'><div>home</div></Route>
    </Switch>
  </MemoryRouter>
)

describe('PartnerSignupRoute', () => {
  it('shows the form when the project allows that sign up', () => {
    visit('/signup_business', { kind: 'business', configs: { business_signup_allow: { value: '1' } } })
    expect(screen.getByText('signup-form')).toBeTruthy()
  })

  it('sends the visitor home when the setting is off', () => {
    visit('/signup_business', { kind: 'business', configs: { business_signup_allow: { value: '0' } } })
    expect(screen.queryByText('signup-form')).toBeNull()
    expect(screen.getByText('home')).toBeTruthy()
  })

  it('sends the visitor home when the setting is absent', () => {
    visit('/signup_business', { kind: 'business', configs: {} })
    expect(screen.queryByText('signup-form')).toBeNull()
    expect(screen.getByText('home')).toBeTruthy()
  })

  it('does not allow a kind through the other kind\'s setting', () => {
    visit('/signup_business', { kind: 'driver', configs: { business_signup_allow: { value: '1' } } })
    expect(screen.queryByText('signup-form')).toBeNull()
    expect(screen.getByText('home')).toBeTruthy()
  })

  it('shows neither the form nor the redirect while the settings load', () => {
    const { container } = visit('/signup_business', { kind: 'business', configs: {}, loading: true })
    expect(container.innerHTML).toBe('')
  })
})
