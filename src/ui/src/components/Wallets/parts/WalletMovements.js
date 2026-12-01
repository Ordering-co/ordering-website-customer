import React, { useEffect, useId, useRef, useState } from 'react'
import { useTheme } from 'styled-components'

import { WalletList } from '~components/components/WalletList'
import { useEvent } from '~components/contexts/EventContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { themeImage } from '~/utils/themeTokens'
import { groupByMonth, MOVEMENTS_PAGE } from '../walletsData'
import { useWalletFormat } from './useWalletFormat'
import {
  BlockTitle,
  MonthGroup,
  MoreRow,
  MovementsBlock,
  Row,
  Rows,
  SkeletonBox,
  SkeletonRows,
  VisuallyHidden
} from './styles'

// One movement: the sign and the color say whether it came in, a movement with no description is an adjustment of the balance
const MovementRow = ({ movement, index, isPoints }) => {
  const { t, money, pointsText, parseDate } = useWalletFormat()
  const amount = Number(movement?.amount) || 0
  const incoming = amount > 0
  const sign = incoming ? '+' : amount < 0 ? '−' : ''
  const text = isPoints ? pointsText(Math.abs(amount)) : money(Math.abs(amount))
  return (
    <Row tabIndex={-1} data-index={index} data-doc-section='wallet-transaction'>
      <span className={`arrow${incoming ? ' in' : ''}`} aria-hidden='true'>
        <Icon name={incoming ? 'arrowUp' : 'arrowDown'} />
      </span>
      <div className='what'>
        <p className='title'>{movement?.description || t('WALLET_BALANCE_ADJUSTMENT', 'Balance adjustment')}</p>
        <p className='when'>{parseDate(movement?.created_at)}</p>
      </div>
      <p className={`amount${incoming ? ' in' : ''}`}><bdi>{sign}{text}</bdi></p>
    </Row>
  )
}

// The loading state has the shape of the list: a title and rows as high as a real one
export const MovementsSkeleton = () => {
  const { t } = useWalletFormat()
  return (
    <>
      <VisuallyHidden role='status'>{t('LOADING_WALLET', 'Loading your wallet')}</VisuallyHidden>
      <SkeletonRows aria-hidden='true'>
        {[...Array(5).keys()].map((i) => <SkeletonBox key={i} $size='xl' />)}
      </SkeletonRows>
    </>
  )
}

const MovementsView = (props) => {
  const { walletList, transactionsList, walletType, title, onRetry } = props
  const { t, monthOf, monthName } = useWalletFormat()
  const theme = useTheme()
  const [events] = useEvent()
  const headingId = useId()
  const [shown, setShown] = useState(MOVEMENTS_PAGE)
  const listRef = useRef(null)
  const focusFrom = useRef(null)

  const wallet = walletList?.wallets?.find((entry) => entry.type === walletType)
  const loading = !!(walletList?.loading || transactionsList?.loading)
  const error = !loading && !!(walletList?.error || transactionsList?.error)
  const all = transactionsList?.list?.[`wallet:${wallet?.id}`] || []
  const groups = groupByMonth(all.slice(0, shown), monthOf, monthName)
  const rest = all.length - shown
  const isPoints = walletType === 'credit_point'

  const showMore = () => {
    focusFrom.current = shown
    setShown(shown + MOVEMENTS_PAGE)
  }
  // the movement that "Show more" reveals first takes the focus, so the keyboard goes on from there
  useEffect(() => {
    if (focusFrom.current == null) return
    listRef.current?.querySelector(`[data-index="${focusFrom.current}"]`)?.focus({ preventScroll: true })
    focusFrom.current = null
  }, [shown])

  return (
    <MovementsBlock aria-labelledby={headingId} data-doc-section='wallet-activity' data-doc-state={loading ? 'loading' : error ? 'error' : all.length ? 'activity' : 'no-activity'}>
      <BlockTitle id={headingId}>{title}</BlockTitle>
      {loading && <MovementsSkeleton />}
      {error && (
        <NotFoundSource
          compact
          variant='notFound'
          headingLevel='h3'
          icon='wallet'
          content={t('ERROR_NOT_FOUND_TRANSACTIONS', 'Sorry, an error has occurred')}
          subtitle={t('WALLET_CHECK_CONNECTION', 'Check your connection and try again.')}
          btnTitle={t('RETRY', 'Retry')}
          onClickButton={onRetry}
        />
      )}
      {!loading && !error && all.length === 0 && (
        <NotFoundSource
          compact
          variant='empty'
          headingLevel='h3'
          icon='wallet'
          image={themeImage(theme, 'empty.transactions')}
          content={t('WALLET_NO_MOVEMENTS', 'No movements yet')}
          subtitle={isPoints
            ? t('WALLET_NO_MOVEMENTS_POINTS', 'You will see the points you earn with your orders and the ones you use at checkout.')
            : t('WALLET_NO_MOVEMENTS_CASH', 'You will see refunds, redeemed gift cards and what you use at checkout.')}
          btnTitle={t('GO_HOME', 'Go to home')}
          onClickButton={() => events.emit('go_to_page', { page: 'home' })}
        />
      )}
      {!loading && !error && all.length > 0 && (
        <div ref={listRef} style={{ display: 'contents' }}>
          {groups.map((group) => (
            <MonthGroup key={group.key}>
              <h3>{group.label}</h3>
              <Rows>
                {group.items.map(({ movement, index }) => (
                  <MovementRow key={`${movement.id ?? index}`} movement={movement} index={index} isPoints={isPoints} />
                ))}
              </Rows>
            </MonthGroup>
          ))}
          {rest > 0 && (
            <MoreRow>
              <Button type='button' appearance='outline' onClick={showMore}>
                {t('WALLET_SHOW_MORE', 'Show _count_ more').replace('_count_', Math.min(rest, MOVEMENTS_PAGE))}
              </Button>
            </MoreRow>
          )}
        </div>
      )}
    </MovementsBlock>
  )
}

// The movements of one wallet: its own controller loads them (wallets and the history of the wallet that is shown), so a
// wallet is fetched when it is chosen and kept when the customer comes back to it. `attempt` restarts it (Retry).
export const WalletMovements = ({ walletType, title, attempt = 0, onRetry }) => (
  <WalletList
    key={attempt}
    UIComponent={MovementsView}
    walletType={walletType}
    title={title}
    onRetry={onRetry}
  />
)
