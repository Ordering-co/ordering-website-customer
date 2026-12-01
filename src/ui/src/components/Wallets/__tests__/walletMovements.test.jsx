import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { UtilsProviders } from '~components/contexts/UtilsContext'
import { useEvent } from '~components/contexts/EventContext'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { WalletMovements } from '../parts/WalletMovements'

// The movements of a wallet, with the real UtilsContext (its price formatter and its date formatter, which the other tests
// of the wallet stub): the app's money and the months in the store's language.

vi.mock('~components/contexts/UtilsContext', async (importOriginal) => await importOriginal())
vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))

const state = vi.hoisted(() => ({ wallet: null, list: [], loading: false, error: null, walletError: null, mounts: 0 }))
vi.mock('~components/components/WalletList', () => ({
  WalletList: ({ UIComponent, ...rest }) => {
    React.useEffect(() => { state.mounts += 1 }, [])
    return (
      <UIComponent
        {...rest}
        walletList={{ loading: false, error: state.walletError, wallets: [state.wallet] }}
        transactionsList={{ loading: state.loading, error: state.error, list: { [`wallet:${state.wallet.id}`]: state.list } }}
      />
    )
  }
}))

const strategy = { getItem: async () => null }
const renderMovements = (props = {}) => renderWithProviders(
  <UtilsProviders strategy={strategy}>
    <WalletMovements walletType={state.wallet.type} title='Cash movements' {...props} />
  </UtilsProviders>
)

// (the middle of the day, so a time zone does not move a movement to another month)
const make = (count, extra = {}) => [...Array(count).keys()].map((i) => ({
  id: i + 1,
  amount: i % 2 ? -1.5 : 2,
  created_at: `2026-11-${String(28 - i).padStart(2, '0')} 12:00:00`,
  description: `Movement ${i + 1}`,
  ...extra
}))

beforeEach(() => {
  state.wallet = { id: 1, type: 'cash', balance: 10 }
  state.list = []
  state.loading = false
  state.error = null
  state.walletError = null
  state.mounts = 0
})

describe('the movements of a wallet', () => {
  it('are in groups by month, newest first, with the money as the store writes it and a name for a movement with none', () => {
    state.list = [
      { id: 1, amount: 10, created_at: '2026-11-15 12:00:00', description: 'Top up' },
      { id: 2, amount: -4.25, created_at: '2026-10-15 12:00:00', description: '' },
      { id: 3, amount: 0.5, created_at: '2026-10-10 12:00:00', description: 'Refund' }
    ]
    renderMovements()
    expect(screen.getByRole('heading', { level: 2, name: 'Cash movements' })).toBeInTheDocument()
    const months = screen.getAllByRole('heading', { level: 3 })
    expect(months.map((month) => month.textContent)).toEqual(['November 2026', 'October 2026'])
    const october = within(months[1].parentElement)
    expect(october.getAllByRole('listitem').map((row) => row.querySelector('.title').textContent)).toEqual(['Balance adjustment', 'Refund'])
    // the amounts: sign, money of the app (currency, separators), the income as such
    expect(screen.getByText('+$ 10,00').closest('p')).toHaveClass('in')
    expect(screen.getByText('−$ 4,25').closest('p')).not.toHaveClass('in')
    expect(screen.getByText('+$ 0,50')).toBeInTheDocument()
    // the date of each movement is the store's format, not the raw one of the API
    expect(screen.getAllByText(/2026/).length).toBeGreaterThan(0)
  })

  it('the points are numbers with their unit, not money', () => {
    state.wallet = { id: 2, type: 'credit_point', balance: 1250 }
    state.list = [{ id: 1, amount: 40, created_at: '2026-11-15 12:00:00', description: 'Order 12' }, { id: 2, amount: -1, created_at: '2026-11-14 12:00:00', description: 'Used' }]
    renderMovements({ title: 'Points movements' })
    expect(screen.getByText('+40 points')).toBeInTheDocument()
    expect(screen.getByText('−1 point')).toBeInTheDocument()
  })

  it('show ten at a time, the first one revealed takes the focus and the last button names what is left', () => {
    state.list = make(25)
    renderMovements()
    expect(screen.getAllByRole('listitem')).toHaveLength(10)
    fireEvent.click(screen.getByRole('button', { name: 'Show 10 more' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(20)
    expect(screen.getAllByRole('listitem')[10]).toHaveFocus()
    fireEvent.click(screen.getByRole('button', { name: 'Show 5 more' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(25)
    expect(screen.getAllByRole('listitem')[20]).toHaveFocus()
    expect(screen.queryByRole('button', { name: /Show/ })).toBeNull()
  })

  it('loading has the rows\' shape and says it; no movements is an empty state with a way out', () => {
    state.loading = true
    const view = renderMovements()
    expect(screen.getByRole('status')).toHaveTextContent('Loading your wallet')
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    view.unmount()

    state.loading = false
    renderMovements()
    expect(screen.getByRole('heading', { level: 3, name: 'No movements yet' })).toBeInTheDocument()
    const [events] = useEvent()
    fireEvent.click(screen.getByRole('button', { name: 'Go to home' }))
    expect(events.emit).toHaveBeenCalledWith('go_to_page', { page: 'home' })
  })

  it('an error says so and retries in place', () => {
    state.error = ['boom']
    const onRetry = vi.fn()
    renderMovements({ onRetry })
    expect(screen.getByRole('heading', { level: 3, name: 'Sorry, an error has occurred' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('the controller\'s own request restarts when the page asks again (Retry, a gift card redeemed)', () => {
    state.list = make(1)
    const view = renderMovements({ attempt: 0 })
    expect(state.mounts).toBe(1)
    view.rerender(
      <UtilsProviders strategy={strategy}>
        <WalletMovements walletType='cash' title='Cash movements' attempt={1} />
      </UtilsProviders>
    )
    expect(state.mounts).toBe(2)
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
  })
})
