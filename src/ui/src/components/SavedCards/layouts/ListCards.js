import React, { useRef } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Confirm } from '~ui/src/components/Confirm'
import { BrandMark, CardBadges, removalText, useCardCopy } from '../parts'
import { Info, Row, Rows } from './listStyles'

const NO_CARD = { brandName: null, last4: '', expiry: null }

const CardRow = ({ card, onRemove }) => {
  const [, t] = useLanguage()
  const copy = useCardCopy(card)
  return (
    <Row
      data-doc-control='saved-card-item'
      data-doc-default={card.isDefault ? 'true' : 'false'}
      data-doc-status={card.status || 'unknown'}
    >
      <BrandMark brand={card.brand} />
      <Info>
        <p className='name'><bdi>{copy.label}</bdi></p>
        {(copy.expires || card.isDefault || card.status === 'soon' || card.status === 'expired') && (
          <div className='meta'>
            {copy.expires && <span className={card.status === 'expired' ? 'expired' : undefined}>{copy.expires}</span>}
            <CardBadges card={card} />
          </div>
        )}
      </Info>
      <Button
        type='button'
        appearance='ghost'
        color='danger'
        size='sm'
        data-doc-control='saved-card-delete'
        aria-label={copy.removeNamed}
        onClick={() => onRemove(card)}
      >
        <Icon name='trash' />{t('CARD_REMOVE', 'Remove')}
      </Button>
    </Row>
  )
}

// The window that asks before a card goes: it names the card, says what changes and that it cannot be undone. If the
// removal fails it says so here and Retry asks again.
const RemoveConfirm = ({ removal, onCancel, onConfirm }) => {
  const [, t] = useLanguage()
  // the window leaves with its motion: it keeps the last card it named while it closes
  const last = useRef(null)
  if (removal.card) last.current = removal.card
  const copy = useCardCopy(last.current || NO_CARD)
  return (
    <Confirm
      data-doc-section='saved-card-delete-confirmation'
      title={copy.title}
      content={removal.status === 'error' ? undefined : copy.body}
      acceptText={removal.status === 'error' ? t('RETRY', 'Retry') : t('CARD_REMOVE_CONFIRM', 'Remove card')}
      open={!!removal.card}
      onClose={onCancel}
      onCancel={onCancel}
      onAccept={onConfirm}
      closeOnBackdrop={false}
    >
      {/* what failed is announced where it is, as the wallet's */}
      {removal.status === 'error' && <p role='alert'>{removalText(copy, removal)}</p>}
    </Confirm>
  )
}

/**
 * The clear list (`list`) of saved cards. `d` is what SavedCards hands every design: `cards` (normalized), `removal`
 * ({ card, status, error }), `onAskRemove`, `onCancelRemove`, `onConfirmRemove`.
 */
export const ListCards = ({ d }) => (
  <>
    <Rows data-doc-template='list'>
      {d.cards.map((card) => <CardRow key={card.id} card={card} onRemove={d.onAskRemove} />)}
    </Rows>
    <RemoveConfirm removal={d.removal} onCancel={d.onCancelRemove} onConfirm={d.onConfirmRemove} />
  </>
)

export default ListCards
