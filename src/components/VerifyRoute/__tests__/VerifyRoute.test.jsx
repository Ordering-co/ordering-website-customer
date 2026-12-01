import React from 'react'
import { describe, expect, it } from 'vitest'
import { MemoryRouter, Route, Switch, useLocation } from 'react-router-dom'
import { render } from '@testing-library/react'
import { VerifyRedirect, VerifyRoute } from '../index'

const Page = ({ done, fallbackTo }) => <p>{`page done=${!!done} fallback=${fallbackTo}`}</p>
const Where = () => {
  const location = useLocation()
  return <p data-testid='where'>{`${location.pathname}|${location.state?.from?.pathname}|${location.state?.from?.search}`}</p>
}

describe('VerifyRedirect', () => {
  it('goes to /verify and remembers the page the customer was going to', () => {
    const view = render(
      <MemoryRouter initialEntries={['/checkout?id=3']}>
        <Switch>
          <Route path='/verify'><Where /></Route>
          <Route path='/checkout'><VerifyRedirect /></Route>
        </Switch>
      </MemoryRouter>
    )
    expect(view.getByTestId('where')).toHaveTextContent('/verify|/checkout|?id=3')
  })
})

describe('VerifyRoute', () => {
  const route = (props) => (
    <MemoryRouter initialEntries={['/verify']}>
      <Switch>
        <Route path='/search'><p>the stores</p></Route>
        <Route path='/verify'><VerifyRoute Page={Page} fallbackTo='/search' {...props} /></Route>
      </Switch>
    </MemoryRouter>
  )

  it('is the page while something is left to verify', () => {
    const view = render(route({ required: true, auth: true }))
    expect(view.getByText('page done=false fallback=/search')).toBeInTheDocument()
  })

  it('has nothing to show to whoever has nothing to verify: it goes where the site says', () => {
    const view = render(route({ required: false, auth: true }))
    expect(view.getByText('the stores')).toBeInTheDocument()
  })

  it('stays as the finished page once the customer verified everything on it', () => {
    const view = render(route({ required: true, auth: true }))
    view.rerender(route({ required: false, auth: true }))
    expect(view.getByText('page done=true fallback=/search')).toBeInTheDocument()
  })

  it('a customer who logs out from the page leaves it (it is not a finished verification)', () => {
    const view = render(route({ required: true, auth: true }))
    view.rerender(route({ required: false, auth: false }))
    expect(view.getByText('the stores')).toBeInTheDocument()
  })
})
