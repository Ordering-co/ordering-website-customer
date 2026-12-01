import React, { useEffect, useRef, useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { SheetOverlay } from '~ui/src/components/Overlay/overlays'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { BrandMark, CardBadges, removalText, sentence, useCardCopy } from '../parts'
import { Blank, Cards, Confirmation, Face, FaceBody, Ficha, Layout, Notice, WalletRoot } from './walletStyles'

// A card as it looks in the wallet: its brand, "•••• 1881", when it expires, and its marks in words (a face is one
// control, so no badge inside: the same marks as text)
const CardFace = React.forwardRef(({ card, selected, onSelect }, ref) => {
  const [, t] = useLanguage()
  const copy = useCardCopy(card)
  const tags = [
    card.isDefault && ['check', t('CARD_DEFAULT', 'Default')],
    card.status === 'soon' && ['clock', t('CARD_EXPIRES_SOON', 'Expires soon')],
    card.status === 'expired' && ['warning', t('CARD_EXPIRED', 'Expired')]
  ].filter(Boolean)
  const spoken = [copy.spoken, copy.expires, ...tags.map(([, text]) => text)].filter(Boolean).join(', ')
  return (
    <Face data-default={card.isDefault ? 'true' : 'false'} data-status={card.status || 'unknown'} data-selected={selected ? 'true' : 'false'}>
      <Button
        ref={ref}
        type='button'
        appearance='plain'
        fullWidth
        aria-pressed={selected}
        aria-label={spoken}
        data-doc-control='saved-card-item'
        onClick={() => onSelect(card.id)}
      >
        <FaceBody>
          <span className='top'>
            <BrandMark brand={card.brand} />
            {tags.length > 0 && <span className='tags'>{tags.map(([icon, text]) => <span key={icon}><Icon name={icon} />{text}</span>)}</span>}
          </span>
          <span className='number'><bdi>{card.last4 ? `•••• ${card.last4}` : copy.brandName}</bdi></span>
          <span className='bottom'>
            <span>{card.last4 ? copy.brandName : ''}</span>
            {copy.expires && <span>{copy.expires}</span>}
          </span>
        </FaceBody>
      </Button>
    </Face>
  )
})

// What removing a card means, asked in the card's own card (a sheet on a phone): the card, what changes and that it
// cannot be undone. If it fails, it says so here and Retry asks again.
const RemoveQuestion = ({ card, removal, onCancel, onConfirm }) => {
  const [, t] = useLanguage()
  const copy = useCardCopy(card)
  const title = useRef(null)
  const failed = removal.status === 'error'
  useEffect(() => { title.current?.focus() }, [])
  return (
    <Confirmation
      role='group'
      aria-labelledby='saved-card-remove-title'
      data-doc-section='saved-card-delete-confirmation'
      onKeyDown={(event) => {
        if (event.key === 'Escape') { event.stopPropagation(); onCancel() }
      }}
    >
      <p id='saved-card-remove-title' className='title' tabIndex={-1} ref={title}>{copy.title}</p>
      <p role={failed ? 'alert' : undefined}>{removalText(copy, removal)}</p>
      <div className='actions'>
        <Button type='button' color='danger' size='md' data-doc-control='saved-card-delete-confirm' disabled={removal.status === 'working'} onClick={onConfirm}>
          {failed ? t('RETRY', 'Retry') : t('CARD_REMOVE_CONFIRM', 'Remove card')}
        </Button>
        <Button type='button' color='neutral' appearance='outline' size='md' onClick={onCancel}>{t('CANCEL', 'Cancel')}</Button>
      </div>
    </Confirmation>
  )
}

const CardDetails = ({ card, d, headingId }) => {
  const [, t] = useLanguage()
  const copy = useCardCopy(card)
  const removeRef = useRef(null)
  const asking = d.removal.card?.id === card.id
  const cancel = () => {
    d.onCancelRemove()
    // the question leaves with the focus in it: it goes back to what asked it
    setTimeout(() => removeRef.current?.focus?.(), 0)
  }
  return (
    <Ficha aria-labelledby={headingId} data-doc-section='saved-card-details'>
      <h3 id={headingId}><bdi>{copy.label}</bdi></h3>
      <CardBadges card={card} />
      <dl>
        <dt>{t('CARD_FIELD_BRAND', 'Brand')}</dt>
        <dd>{copy.brandName}</dd>
        {card.last4 && <><dt>{t('CARD_FIELD_LAST4', 'Ending in')}</dt><dd><bdi>{card.last4}</bdi></dd></>}
        {card.expiry && <><dt>{t('CARD_FIELD_EXPIRES', 'Expires')}</dt><dd><bdi>{card.expiry}</bdi></dd></>}
      </dl>
      {asking
        ? <RemoveQuestion card={card} removal={d.removal} onCancel={cancel} onConfirm={d.onConfirmRemove} />
        : (
          <Button
            ref={removeRef}
            type='button'
            color='danger'
            appearance='outline'
            data-doc-control='saved-card-delete'
            aria-label={copy.removeNamed}
            onClick={() => d.onAskRemove(card)}
          >
            <Icon name='trash' />{t('CARD_REMOVE_THIS', 'Remove card')}
          </Button>
          )}
    </Ficha>
  )
}

/**
 * The wallet (`wallet`) of saved cards. `d` is what SavedCards hands every design: `cards` (normalized), `removal`,
 * `onAdd`, `addRef`, `onAskRemove`, `onCancelRemove`, `onConfirmRemove`. Beside the wallet (from the tablet up) the
 * card in view has its own card; on a phone, a card opens it in a sheet.
 */
export const WalletCards = ({ d }) => {
  const [, t] = useLanguage()
  const { width } = useWindowSize()
  const isPhone = width < MOBILE_WEB_MAX_WIDTH
  const [selectedId, setSelectedId] = useState(null)
  const faces = useRef({})
  const chosen = d.cards.find((card) => card.id === selectedId) || null
  // beside the wallet there is always a card in view; on a phone only the one the customer opened
  const inView = chosen || (isPhone ? null : d.cards[0])
  const expired = d.cards.filter((card) => card.status === 'expired')
  const close = () => {
    const id = selectedId
    setSelectedId(null)
    d.onCancelRemove()
    setTimeout(() => faces.current[id]?.focus?.(), 0)
  }
  const seeExpired = () => {
    const first = expired[0]
    setSelectedId(first.id)
    setTimeout(() => {
      faces.current[first.id]?.scrollIntoView?.({ block: 'nearest' })
      if (!isPhone) faces.current[first.id]?.focus?.()
    }, 0)
  }
  // a card leaves (removed): a phone's sheet has nothing to show
  useEffect(() => { if (selectedId !== null && !chosen) setSelectedId(null) }, [selectedId, chosen])

  const notice = expired.length === 1
    ? sentence(t('WALLET_EXPIRED_ONE', '_CARD_ has expired.'), { CARD: expired[0].brandName ? `${expired[0].brandName}${expired[0].last4 ? ` •••• ${expired[0].last4}` : ''}` : t('CARD', 'Card') })
    : sentence(t('WALLET_EXPIRED_MANY', '_NUMBER_ of your cards have expired.'), { NUMBER: expired.length })

  return (
    <WalletRoot data-doc-template='wallet'>
      {expired.length > 0 && (
        <Notice data-doc-section='saved-cards-expired'>
          <Icon name='warning' />
          <p>{notice}</p>
          <Button type='button' color='neutral' appearance='outline' size='sm' data-doc-control='saved-card-see-expired' onClick={seeExpired}>
            {t('CARD_SEE', 'See card')}
          </Button>
        </Notice>
      )}
      <Layout>
        <Cards aria-label={t('WALLET_LABEL', 'Your saved cards')}>
          {d.cards.map((card) => (
            <li key={card.id}>
              <CardFace
                ref={(node) => { faces.current[card.id] = node }}
                card={card}
                selected={inView?.id === card.id}
                onSelect={setSelectedId}
              />
            </li>
          ))}
          <li>
            <Blank>
              {/* a label in its own element wraps in the small blank card (a bare text would end in …) */}
              <Button ref={d.addRef} type='button' color='primary' appearance='outline' layout='multiline' data-doc-control='saved-card-add' onClick={d.onAdd}>
                <Icon name='plusLg' /><span>{t('ADD_CARD', 'Add card')}</span>
              </Button>
            </Blank>
          </li>
        </Cards>
        {!isPhone && inView && <CardDetails key={inView.id} card={inView} d={d} headingId='saved-card-details-title' />}
      </Layout>
      {isPhone && (
        <SheetOverlay open={!!chosen} onClose={close} title={t('CARD_DETAILS_TITLE', 'Card details')}>
          {chosen && <CardDetails key={chosen.id} card={chosen} d={d} headingId='saved-card-sheet-title' />}
        </SheetOverlay>
      )}
    </WalletRoot>
  )
}

export default WalletCards
