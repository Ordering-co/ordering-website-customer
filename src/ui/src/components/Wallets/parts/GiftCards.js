import React, { useEffect, useId, useRef, useState } from 'react'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { useTheme } from 'styled-components'

import { GiftCardOrdersList } from '~components/components/GiftCard/GiftCardOrdersList'
import { PurchaseGiftCard } from '~components/components/GiftCard/PurchaseGiftCard'
import { RedeemGiftCard } from '~components/components/GiftCard/RedeemGiftCard'
import { SendGiftCard } from '~components/components/GiftCard/SendGiftCard'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { Textarea } from '~ui/src/design-system/components/Textarea'
import { FieldLabel } from '~ui/src/styles/Field'
import { themeSpace } from '~/utils/themeTokens'
import { useWalletFormat } from './useWalletFormat'
import {
  Amounts,
  AmountLabel,
  BlockTitle,
  FieldError,
  FieldWrap,
  FoldLabel,
  Form,
  GiftBlock,
  MineItem,
  MineList,
  MoreRow,
  Notice,
  Text
} from './styles'

// The id the block of the gift cards carries: a link to `/wallets?wallet=gift_card#gift-cards` lands on it
export const GIFT_CARDS_ID = 'gift-cards'

// A code is four characters, a dash, four, a dash and four, in capitals, as it is typed
export const formatGiftCode = (raw) => {
  const clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return (clean.match(/.{1,4}/g) || []).join('-')
}

const messageOf = (error) => [].concat(error || []).filter((line) => typeof line === 'string' && line.trim()).join(' ')

/* ---------------- Redeem a gift card, in the page ---------------- */

const RedeemForm = (props) => {
  const { actionState, redeemedGiftCard, handleApply, setRedeemedGiftCard } = props
  const { t, money, pointsText } = useWalletFormat()
  const id = useId()
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [missing, setMissing] = useState({})
  const codeRef = useRef(null)
  const passwordRef = useRef(null)

  // the card is applied: the fields are free for the next one
  useEffect(() => {
    if (!redeemedGiftCard) return
    setCode('')
    setPassword('')
  }, [redeemedGiftCard])

  const edit = (setter, field) => (event) => {
    setter(field === 'code' ? formatGiftCode(event.target.value) : event.target.value)
    if (missing[field]) setMissing({ ...missing, [field]: false })
    if (redeemedGiftCard) setRedeemedGiftCard(null)
  }

  const submit = (event) => {
    event.preventDefault()
    const next = { code: !code, password: !password }
    setMissing(next)
    if (next.code) return codeRef.current?.focus()
    if (next.password) return passwordRef.current?.focus()
    handleApply({ code, password })
  }

  const requestError = actionState?.error && !actionState?.loading
    ? messageOf(actionState.error) || t('WALLET_GIFT_REDEEM_ERROR', 'Check the code and the password and try again.')
    : ''
  const sender = [redeemedGiftCard?.author?.name, redeemedGiftCard?.author?.lastname].filter(Boolean).join(' ')
  const amount = redeemedGiftCard?.type === 'credit_point' ? pointsText(redeemedGiftCard?.amount) : money(redeemedGiftCard?.amount)

  return (
    <Form onSubmit={submit} noValidate autoComplete='off' data-doc-section='gift-card-redeem'>
      <FieldWrap>
        <FieldLabel htmlFor={`${id}-code`}>{t('GIFT_CARD_CODE', 'Gift card code')}</FieldLabel>
        <Input
          id={`${id}-code`}
          ref={codeRef}
          dir='ltr'
          type='text'
          value={code}
          autoComplete='off'
          autoCapitalize='characters'
          spellCheck={false}
          placeholder='XXXX-XXXX-XXXX'
          invalid={missing.code}
          aria-describedby={missing.code ? `${id}-code-error` : undefined}
          onChange={edit(setCode, 'code')}
        />
        {missing.code && <FieldError id={`${id}-code-error`}>{t('GIFT_CARD_CODE_REQUIRED', 'Enter the code of the gift card.')}</FieldError>}
      </FieldWrap>
      <FieldWrap>
        <FieldLabel htmlFor={`${id}-password`}>{t('GIFT_CARD_PASSWORD', 'Gift card password')}</FieldLabel>
        <Input
          id={`${id}-password`}
          ref={passwordRef}
          type='password'
          value={password}
          autoComplete='new-password'
          invalid={missing.password}
          aria-describedby={missing.password ? `${id}-password-error` : undefined}
          onChange={edit(setPassword, 'password')}
        />
        {missing.password && <FieldError id={`${id}-password-error`}>{t('GIFT_CARD_PASSWORD_REQUIRED', 'Enter the password of the gift card.')}</FieldError>}
      </FieldWrap>
      {requestError && <FieldError role='alert'>{requestError}</FieldError>}
      <Button type='submit' fullWidth loading={!!actionState?.loading}>
        {t('APPLY_TO_YOUR_BALANCE', 'Apply to your balance')}
      </Button>
      <div role='status'>
        {redeemedGiftCard && (
          <Notice $tone='success'>
            <span className='glyph' aria-hidden='true'><Icon name='checkCircleFill' /></span>
            <div className='copy'>
              <p>
                <bdi>{sender
                  ? t('WALLET_GIFT_REDEEMED_FROM', 'You redeemed _amount_ from _name_. It is in your wallet now.').replace('_amount_', amount).replace('_name_', sender)
                  : t('WALLET_GIFT_REDEEMED', 'You redeemed _amount_. It is in your wallet now.').replace('_amount_', amount)}
                </bdi>
              </p>
              {redeemedGiftCard?.title && <p>{redeemedGiftCard.title}</p>}
              {redeemedGiftCard?.message && <p>{redeemedGiftCard.message}</p>}
            </div>
          </Notice>
        )}
      </div>
    </Form>
  )
}

// `fold`: a phone folds the block under its title; a wide screen shows it open. `open` starts it open (the link to the gift
// cards lands on it).
export const RedeemBlock = ({ fold = false, open: initiallyOpen = false, headingLevel = 'h2' }) => {
  const { t } = useWalletFormat()
  const ids = useId()
  const [open, setOpen] = useState(initiallyOpen)
  const shown = !fold || open
  const title = t('REDEEM_GIFT_CARD', 'Redeem a gift card')
  return (
    <GiftBlock aria-labelledby={`${ids}-title`} data-doc-section='gift-card-redeem-block'>
      {fold
        ? (
          <BlockTitle as={headingLevel} id={`${ids}-title`}>
            <Button
              type='button'
              appearance='ghost'
              color='neutral'
              fullWidth
              layout='multiline'
              aria-expanded={shown}
              aria-controls={`${ids}-panel`}
              onClick={() => setOpen(!open)}
            >
              <Icon name='gift' /><FoldLabel>{title}</FoldLabel><Icon name={shown ? 'chevronUp' : 'chevronDown'} />
            </Button>
          </BlockTitle>
          )
        : <BlockTitle as={headingLevel} id={`${ids}-title`}>{title}</BlockTitle>}
      <div id={`${ids}-panel`} hidden={!shown}>
        <RedeemGiftCard UIComponent={RedeemForm} />
      </div>
    </GiftBlock>
  )
}

/* ---------------- Give a gift card: buy one ---------------- */

const GiveUI = (props) => {
  const { productsListState, selectedProduct, setSelectedProduct, handleAccept } = props
  const { t, money } = useWalletFormat()
  const theme = useTheme()
  // the purchase puts the card in a cart (a request): a second click while it goes must not add another
  const [buying, setBuying] = useState(false)
  const products = [...(productsListState?.products || [])].sort((a, b) => a.price - b.price)
  const chosen = products.find((product) => product.id === selectedProduct?.id) || products[0]

  if (productsListState?.loading) {
    return <Skeleton count={2} height={themeSpace(theme, 'xxxl')} style={{ marginBottom: themeSpace(theme, 'sm') }} />
  }
  if (!products.length) {
    return <Text>{t('NO_GIFT_CARDS_AVAILABLE', 'No gift cards available right now')}</Text>
  }
  return (
    <>
      <Amounts role='group' aria-label={t('WALLET_GIFT_AMOUNT', 'Choose the amount of the gift card')}>
        {products.map((product) => {
          // two cards of the same amount are told apart by their name
          const twin = products.filter((other) => other.price === product.price).length > 1
          return (
            <Chip
              key={product.id}
              size='lg'
              selected={product.id === chosen.id}
              onClick={() => setSelectedProduct(product)}
            >
              <AmountLabel>
                <span>{money(product.price)}</span>
                {twin && <small>{product.name}</small>}
              </AmountLabel>
            </Chip>
          )
        })}
      </Amounts>
      <Button
        type='button'
        fullWidth
        busy={buying}
        onClick={async () => {
          if (buying) return
          setBuying(true)
          try {
            await handleAccept(chosen)
          } finally {
            setBuying(false)
          }
        }}
      >
        {t('WALLET_GIFT_BUY', 'Buy a _amount_ gift card').replace('_amount_', money(chosen.price))}
      </Button>
    </>
  )
}

export const GiveBlock = ({ headingLevel = 'h2' }) => {
  const { t } = useWalletFormat()
  const id = useId()
  return (
    <GiftBlock aria-labelledby={`${id}-title`} data-doc-section='gift-card-purchase'>
      <BlockTitle as={headingLevel} id={`${id}-title`}>{t('WALLET_GIFT_GIVE', 'Give a gift card')}</BlockTitle>
      <Text>{t('WALLET_GIFT_GIVE_TEXT', 'Pick an amount and pay. Then you choose who gets it.')}</Text>
      <PurchaseGiftCard UIComponent={GiveUI} />
    </GiftBlock>
  )
}

/* ---------------- The ones you bought: send and resend ---------------- */

const SendForm = (props) => {
  const { actionState, handleSendGiftCard, sentTick, onSent, onCancel, card, amount } = props
  const { t } = useWalletFormat()
  const id = useId()
  const emailRef = useRef(null)
  const [values, setValues] = useState({ email: '', user_name: '', title: '', message: '' })
  const [missing, setMissing] = useState(false)

  useEffect(() => { emailRef.current?.focus() }, [])
  // the controller says "sent" after every request: it counts as sent when it did not fail
  useEffect(() => {
    if (sentTick > 0 && !actionState?.loading && !actionState?.error) onSent()
  }, [sentTick])

  const set = (field) => (event) => {
    setValues({ ...values, [field]: event.target.value })
    if (field === 'email') setMissing(false)
  }
  const submit = (event) => {
    event.preventDefault()
    if (!values.email.trim()) {
      setMissing(true)
      emailRef.current?.focus()
      return
    }
    handleSendGiftCard({ ...values, email: values.email.trim() })
  }

  return (
    <Form
      onSubmit={submit}
      noValidate
      autoComplete='off'
      aria-label={t('WALLET_GIFT_SEND_OF', 'Send the _amount_ gift card').replace('_amount_', amount)}
      onKeyDown={(event) => { if (event.key === 'Escape') onCancel() }}
      data-doc-section='gift-card-send'
      data-card={card.id}
    >
      <FieldWrap>
        <FieldLabel htmlFor={`${id}-email`}>{t('GIFT_CARD_TO', 'To')}</FieldLabel>
        <Input
          id={`${id}-email`}
          ref={emailRef}
          type='email'
          value={values.email}
          autoComplete='off'
          placeholder={t('ENTER_AN_EMAIL', 'Enter an email')}
          invalid={missing}
          aria-describedby={missing ? `${id}-email-error` : undefined}
          onChange={set('email')}
        />
        {missing && <FieldError id={`${id}-email-error`}>{t('VALIDATION_ERROR_EMAIL_REQUIRED', 'The field Email is required').replace('_attribute_', t('EMAIL', 'Email'))}</FieldError>}
      </FieldWrap>
      <FieldWrap>
        <FieldLabel htmlFor={`${id}-name`}>{t('NAME', 'Name')}</FieldLabel>
        <Input id={`${id}-name`} type='text' value={values.user_name} autoComplete='off' placeholder={t('WRITE_A_NAME', 'Write a name')} onChange={set('user_name')} />
      </FieldWrap>
      <FieldWrap>
        <FieldLabel htmlFor={`${id}-title`}>{t('TITLE', 'Title')}</FieldLabel>
        <Input id={`${id}-title`} type='text' value={values.title} autoComplete='off' onChange={set('title')} />
      </FieldWrap>
      <FieldWrap>
        <FieldLabel htmlFor={`${id}-message`}>{t('MESSAGES', 'Messages')}</FieldLabel>
        <Textarea id={`${id}-message`} rows={3} value={values.message} autoComplete='off' placeholder={t('TYPE_YOUR_MESSAGE_HERE', 'Type your message here')} onChange={set('message')} />
      </FieldWrap>
      <Amounts>
        <Button type='submit' loading={!!actionState?.loading}>{t('SEND_GIFT_CARD', 'Send gift card')}</Button>
        <Button type='button' appearance='ghost' color='neutral' onClick={onCancel}>{t('CANCEL', 'Cancel')}</Button>
      </Amounts>
    </Form>
  )
}

const MineCard = ({ card, onSent }) => {
  const { t, money, parseDate } = useWalletFormat()
  const id = useId()
  const buttonRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [sentTick, setSentTick] = useState(0)
  const amount = money(card?.order_product?.price)
  const status = { pending: t('WALLET_GIFT_NOT_SENT', 'Not sent yet'), sent: t('SENT', 'Sent'), activated: t('REDEEMED', 'Redeemed') }[card?.status] || card?.status
  const resend = card?.status === 'sent'
  const canSend = card?.status === 'pending' || resend

  const close = () => {
    setOpen(false)
    // the focus goes back to the button that opened the form
    requestAnimationFrame(() => buttonRef.current?.focus())
  }

  return (
    <MineItem data-doc-section='gift-card-bought'>
      <div className='top'>
        <div className='info'>
          <p className='amount'>{amount}</p>
          <p className='meta'>{[card?.order_product?.name, parseDate(card?.created_at), status].filter(Boolean).join(' · ')}</p>
        </div>
        {canSend && (
          <Button
            ref={buttonRef}
            type='button'
            appearance='outline'
            size='sm'
            aria-expanded={open}
            aria-controls={`${id}-form`}
            aria-label={(resend
              ? t('WALLET_GIFT_RESEND_OF', 'Resend the _amount_ gift card')
              : t('WALLET_GIFT_SEND_OF', 'Send the _amount_ gift card')).replace('_amount_', amount)}
            onClick={() => (open ? close() : setOpen(true))}
          >
            {resend ? t('WALLET_GIFT_RESEND', 'Resend') : t('SEND', 'Send')}
          </Button>
        )}
      </div>
      {open && (
        <div id={`${id}-form`}>
          <SendGiftCard
            UIComponent={SendForm}
            showToastMsg
            giftCardId={card.id}
            setIsGiftCardSent={() => setSentTick((tick) => tick + 1)}
            sentTick={sentTick}
            card={card}
            amount={amount}
            onCancel={close}
            onSent={() => { close(); onSent() }}
          />
        </div>
      )}
    </MineItem>
  )
}

const MineUI = (props) => {
  const { giftCards, paginationProps, loadMoreOrders, goToPage, onSent } = props
  const { t } = useWalletFormat()
  const theme = useTheme()
  const list = giftCards?.list || []
  const more = paginationProps?.totalPages && paginationProps.currentPage < paginationProps.totalPages
  return (
    <>
      {list.length > 0 && (
        <MineList>
          {list.map((card) => <MineCard key={card.id} card={card} onSent={onSent} />)}
        </MineList>
      )}
      {giftCards?.loading && <Skeleton count={list.length ? 1 : 2} height={themeSpace(theme, 'xxxl')} style={{ marginBottom: themeSpace(theme, 'sm') }} />}
      {!giftCards?.loading && giftCards?.error && (
        <>
          <FieldError role='alert'>{t('WALLET_GIFT_BOUGHT_ERROR', 'We could not load your gift cards.')}</FieldError>
          <Button type='button' appearance='outline' onClick={() => goToPage(1)}>{t('RETRY', 'Retry')}</Button>
        </>
      )}
      {!giftCards?.loading && !giftCards?.error && list.length === 0 && (
        <Text>{t('WALLET_GIFT_BOUGHT_EMPTY', 'You have not bought any gift cards yet.')}</Text>
      )}
      {more && !giftCards?.loading && (
        <MoreRow>
          <Button type='button' appearance='outline' onClick={loadMoreOrders}>{t('WALLET_SHOW_MORE_PLAIN', 'Show more')}</Button>
        </MoreRow>
      )}
    </>
  )
}

export const MineBlock = ({ headingLevel = 'h2' }) => {
  const { t } = useWalletFormat()
  const id = useId()
  const [refreshOrders, setRefreshOrders] = useState(false)
  return (
    <GiftBlock aria-labelledby={`${id}-title`} data-doc-section='gift-card-bought-list'>
      <BlockTitle as={headingLevel} id={`${id}-title`}>{t('WALLET_GIFT_BOUGHT', 'The ones you bought')}</BlockTitle>
      <GiftCardOrdersList
        UIComponent={MineUI}
        refreshOrders={refreshOrders}
        setRefreshOrders={setRefreshOrders}
        onSent={() => setRefreshOrders(true)}
      />
    </GiftBlock>
  )
}

/* ---------------- What the page shows of the gift cards ---------------- */

export const GiftCardsHero = () => {
  const { t } = useWalletFormat()
  return (
    <Notice data-doc-section='gift-card-hero'>
      <span className='glyph' aria-hidden='true'><Icon name='gift' /></span>
      <p className='copy'>{t('GIFT_CARD_WALLET_TITLE', 'Give the gift of special moments with our Gift Cards')}</p>
    </Notice>
  )
}

// The sections of the theme (pages.wallets, group gift_card) that have a block here, and the one that has no section (the
// ones the customer bought) after them
export const giftCardRenderers = ({ fold = false, open = false } = {}) => ({
  gift_card_hero: () => <GiftCardsHero />,
  gift_card_redeem: () => <RedeemBlock fold={fold} open={open} />,
  gift_card_purchase: () => <GiveBlock />
})
