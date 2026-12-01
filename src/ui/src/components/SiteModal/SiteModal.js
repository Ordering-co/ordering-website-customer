import React, { useEffect, useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import { useHistory } from 'react-router-dom'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { safeInternalPath } from '~/utils/safeInternalPath'
import { themeColor } from '~/utils/themeColors'
import { themeSurfaceLogo } from '~/utils/siteBranding'
import { Dialog, DialogClose, DialogContent, DialogTitle, closeButtonProps } from '~ui/src/design-system/components/Dialog'
import { Sheet, SheetContent } from '~ui/src/design-system/components/Sheet'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Dot } from '~ui/src/design-system/components/Dot'
import { QrCode } from './qrCode'
import {
  Actions, Badge, Banner, Body, Brand, CloseSlot, Code, CodeRow, Divider, Exit, Frame, Hint, Kicker, Lead, Live, Notice, Perforation,
  Perks, Photo, QrBox, QrRow, Rows, Side, Split, Stage, Stores, Tag, TicketHead, Title
} from './styles'

// How long "Copied" stays on the button before it says "Copy code" again.
const COPIED_MS = 3000
// What Base UI says closed the layer, as the callers know it (the exit link is ours: 'dismiss_link').
const REASONS = { 'escape-key': 'escape', 'outside-press': 'outside' }
// The theme's modal size (its width from the phone cut up): a split with its picture needs the widest, the rest a single column.
const SIZES = { split: 'xl', single: 'sm' }

const lines = (text) => String(text ?? '').split('\n').map((line) => line.trim()).filter(Boolean)
const httpUrl = (value) => (/^https?:\/\/\S+$/i.test(String(value ?? '').trim()) ? String(value).trim() : undefined)

// The store of the visitor's phone first, else the one the site has (App Store before Google Play).
const phoneStore = (links) => {
  const agent = typeof navigator === 'undefined' ? '' : navigator.userAgent
  const android = /Android/i.test(agent)
  const ios = /iPhone|iPad|iPod|Macintosh.*Mobile/i.test(agent)
  if (android && links.android) return 'android'
  if (ios && links.ios) return 'ios'
  return links.ios ? 'ios' : links.android ? 'android' : null
}

// navigator.clipboard needs a secure context and a permission; a selected temporary field is the old way that still works.
const writeClipboard = async (text) => {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    if (typeof document.execCommand !== 'function') return false
    const field = document.createElement('textarea')
    field.value = text
    field.setAttribute('readonly', '')
    field.style.position = 'fixed'
    document.body.appendChild(field)
    field.select()
    try {
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      document.body.removeChild(field)
    }
  }
}

const TABBABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Tab goes round inside the modal at once. Base UI's focus guards redirect a frame late, so a Tab that comes sooner (a held key, a
// driven keyboard) reaches the guard and goes on out of the window (the repo's pieces make the page inert, which
// leaves the focus nowhere). Wrapping at the ends here never reaches the guards; `start` is the modal's own container, where
// the focus begins, and Shift+Tab from it goes to the last control.
const keepTabInside = (start) => (event) => {
  if (event.key !== 'Tab') return
  const items = [...event.currentTarget.querySelectorAll(TABBABLE)].filter((el) => !el.closest('[inert], [hidden]'))
  if (!items.length) return
  const active = document.activeElement
  const wrapBack = event.shiftKey && (active === items[0] || active === start.current)
  const wrapOn = !event.shiftKey && active === items[items.length - 1]
  if (!wrapBack && !wrapOn) return
  event.preventDefault()
  items[wrapBack ? items.length - 1 : 0].focus({ preventScroll: true })
}

/**
 * Where the main action goes: `{ app: true }` (the stores), `{ href, internal }` (a page of the site or another address) or
 * null when there is nowhere valid to go, and the button is not drawn. An app modal whose target was left on the schema's
 * default (`url`, no address) is still the app's.
 */
const destination = (modal, links) => {
  // the app template only goes to the stores (the Builder offers no other target); '/app' repeats APP_PATH of PageSections/AppCta.js, whose import would pull the landing styles into this chunk
  const url = String(modal.cta_url ?? '').trim()
  const internal = safeInternalPath(url)
  const external = httpUrl(url)
  const target = modal.template === 'app' && modal.cta_target === 'url' && !internal && !external ? 'app_store' : modal.cta_target
  if (target === 'app_store') return links.ios || links.android ? { app: true } : null
  if (target === 'promotions') return { href: '/promotions', internal: '/promotions' }
  if (target === 'url') return internal ? { href: internal, internal } : external ? { href: external } : null
  return null
}

/**
 * One of the website's announcement modals : `modal` is a slot of `site.modals`. A Dialog on a desktop and a bottom
 * Sheet under the phone cut, with the theme's own buttons and type. `onClose(reason)` says why it asked to close
 * ('escape' | 'outside' | 'close_button' | 'dismiss_link'); `onAction({ kind })` what the visitor did ('cta' | 'copy_code' |
 * 'app_store' | 'google_play'): the caller counts it and, for a link, closes the modal. `appLinks`: the store addresses.
 */
export const SiteModal = ({ slot, modal, open, onClose, onAction, appLinks }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const { width } = useWindowSize()
  const [copied, setCopied] = useState(false)
  const frame = useRef(null)
  // the entrance plays when `open` turns true after mounting, so a modal mounted open opens from its first effect
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  useEffect(() => {
    if (!copied) return undefined
    const timer = setTimeout(() => setCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [copied])

  const template = modal?.template
  const variant = modal?.variant === 'b' ? 'b' : 'a'
  if (!['app', 'offer', 'announcement'].includes(template)) return null

  const mobile = typeof width === 'number' && width < MOBILE_WEB_MAX_WIDTH
  const links = { ios: httpUrl(appLinks?.ios), android: httpUrl(appLinks?.android) }
  const title = String(modal.title ?? '').trim()
  const text = String(modal.text ?? '').trim()
  const eyebrow = String(modal.eyebrow ?? '').trim()
  const code = String(modal.code ?? '').trim()
  // 3B is the variant without a picture; 1B and 2B use it as the phone and the logo
  const image = template === 'announcement' && variant === 'b' ? undefined : httpUrl(modal.image)
  const where = destination(modal, links)
  const key = `${template}${variant}`
  // the desktop's close sits over the picture, or over the brand color of a panel, and not over the surface the theme drew it for
  const overMedia = { appa: !!image, appb: false, offera: !!image, offerb: true, announcementa: !!image, announcementb: false }[key]
  // nothing above the text but the surface: it leaves room for the close button
  const clear = !image || key === 'appb'

  const handleOpenChange = (next, details) => {
    if (!next) onClose?.(REASONS[details?.reason] ?? 'close_button')
  }
  const fire = (kind) => onAction?.({ kind })
  const exitLabel = { app: t('SITE_MODAL_DISMISS_WEB', 'Keep ordering on the web'), offer: t('SITE_MODAL_DISMISS_OFFER', 'No thanks'), announcement: t('SITE_MODAL_DISMISS_NOTICE', 'Not now') }[template]

  const go = (event) => {
    fire('cta')
    const plain = event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    if (where.internal && plain && history) {
      event.preventDefault()
      history.push(where.internal)
    }
  }
  const copy = async () => {
    fire('copy_code')
    if (await writeClipboard(code)) setCopied(true)
  }

  const ctaLabel = String(modal.cta_label ?? '').trim() || (where?.app
    ? t('SITE_MODAL_CTA_APP', 'Get the app')
    : modal.cta_target === 'promotions' ? t('SITE_MODAL_CTA_PROMOTIONS', 'See promotions') : t('SITE_MODAL_CTA_MORE', 'Learn more'))
  const external = where?.href && !where.internal
  const cta = (extra) => where?.href && (
    <Button
      size='lg'
      fullWidth
      nativeButton={false}
      render={<a href={where.href} {...(external && { target: '_blank', rel: 'noopener noreferrer' })} />}
      onClick={go}
      {...extra}
    >
      {ctaLabel}
    </Button>
  )

  const store = (which) => {
    const isApple = which === 'ios'
    return (
      <Button
        key={which}
        size='lg'
        fullWidth
        color='inverse'
        nativeButton={false}
        render={<a href={links[which]} target='_blank' rel='noopener noreferrer' />}
        onClick={() => fire(isApple ? 'app_store' : 'google_play')}
        aria-label={isApple ? t('SITE_MODAL_APP_STORE_LABEL', 'Download on the App Store') : t('SITE_MODAL_PLAY_STORE_LABEL', 'Get it on Google Play')}
      >
        <Icon name={isApple ? 'apple' : 'google'} />
        {isApple ? t('SITE_MODAL_APP_STORE', 'App Store') : t('SITE_MODAL_PLAY_STORE', 'Google Play')}
      </Button>
    )
  }
  const phone = where?.app ? phoneStore(links) : null
  // a phone gets one button to its own store; a desktop the code to scan and both stores
  const appBlock = where?.app && (mobile
    ? (
      <Actions>
        <Button
          size='lg'
          fullWidth
          {...(key === 'appa' && { color: 'neutral', appearance: 'outline' })}
          nativeButton={false}
          render={<a href={links[phone]} target='_blank' rel='noopener noreferrer' />}
          onClick={() => fire(phone === 'ios' ? 'app_store' : 'google_play')}
        >
          {ctaLabel}
        </Button>
        {key === 'appb' && <Hint>{t('SITE_MODAL_APP_HINT', 'Opens the App Store or Google Play for your phone.')}</Hint>}
      </Actions>
      )
    : (
      <>
        {key === 'appa' && (
          <QrRow>
            <QrBox><QrCode value={new URL('/app', window.location.origin).href} color={themeColor(theme, 'text')} label={t('SITE_MODAL_QR_LABEL', 'QR code to download the app')} /></QrBox>
            <p><strong>{t('SITE_MODAL_QR_TITLE', 'Scan to get the app')}</strong>{t('SITE_MODAL_QR_TEXT', 'Point your phone camera here, or pick your store below.')}</p>
          </QrRow>
        )}
        <Stores>{['ios', 'android'].filter((which) => links[which]).map(store)}</Stores>
      </>
      ))

  const heading = title && <DialogTitle render={<Title $display={key === 'offerb'} />}>{title}</DialogTitle>
  const kicker = eyebrow && <Kicker>{eyebrow}</Kicker>
  const lead = text && <Lead>{text}</Lead>
  const exit = (
    <Exit>
      <Button appearance='link' linkVariant='muted' onClick={() => onClose?.('dismiss_link')}>{exitLabel}</Button>
    </Exit>
  )
  const picture = image && <img className='art' src={image} alt='' />
  // 1B's panel is the primary color: the site's logo that reads on it, with the plate the theme gives it when only the other kind exists
  const logo = key === 'appb' ? themeSurfaceLogo(theme, 'logotype', { background: themeColor(theme, 'primary'), fallback: '' }) : null
  const panel = (image || logo?.src) && (
    <Side $mobile={mobile} $bare={!image}>
      {logo?.src && <Brand $bare={!image} $plate={logo.plate}><img src={logo.src} alt='' /></Brand>}
      {picture}
    </Side>
  )

  let content
  if (key === 'appa') {
    content = (
      <>
        {image && <Stage $mobile={mobile}>{picture}</Stage>}
        <Body $mobile={mobile} $clear={clear} $center>
          {kicker}{heading}{lead}
          <Divider aria-hidden='true' />
          {appBlock}
          {exit}
        </Body>
      </>
    )
  } else if (key === 'appb') {
    content = (
      <Split $mobile={mobile} $side={!!panel && !mobile}>
        {panel}
        <Body $mobile={mobile} $clear={clear}>
          {kicker}{heading}
          {/* the lines of the text are the app's advantages, not a paragraph */}
          {lines(text).length > 0 && <Perks>{lines(text).map((perk) => <li key={perk}><Dot color='primary' />{perk}</li>)}</Perks>}
          {appBlock}
          {exit}
        </Body>
      </Split>
    )
  } else if (key === 'offera') {
    content = (
      <>
        {image && <Banner $mobile={mobile}>{picture}</Banner>}
        <Body $mobile={mobile} $clear={clear}>
          {kicker}{heading}{lead}
          <Actions>{cta()}</Actions>
          {exit}
        </Body>
      </>
    )
  } else if (key === 'offerb') {
    content = (
      <>
        <TicketHead $mobile={mobile}>
          {image && <Badge>{picture}</Badge>}
          {kicker}{heading}
          {text && <p>{text}</p>}
        </TicketHead>
        <Perforation aria-hidden='true' />
        <Body $mobile={mobile} $center>
          {code && (
            <CodeRow>
              <Code>{code}</Code>
              <Button color={copied ? 'success' : 'inverse'} onClick={copy}>
                {copied ? t('SITE_MODAL_COPIED', 'Copied') : t('SITE_MODAL_COPY_CODE', 'Copy code')}
              </Button>
            </CodeRow>
          )}
          <Live aria-live='polite' role='status'>{copied ? t('SITE_MODAL_COPIED', 'Copied') : ''}</Live>
          <Actions>{cta({ color: 'inverse' })}</Actions>
          {exit}
        </Body>
      </>
    )
  } else if (key === 'announcementa') {
    content = (
      <>
        {image && <Photo $mobile={mobile}>{picture}{eyebrow && <Tag $mobile={mobile}>{eyebrow}</Tag>}</Photo>}
        <Body $mobile={mobile} $clear={clear}>
          {!image && kicker}{heading}{lead}
          <Actions>{cta()}</Actions>
          {exit}
        </Body>
      </>
    )
  } else {
    content = (
      <Body $mobile={mobile} $clear>
        <Notice><Icon name='clock' size='lg' /></Notice>
        {kicker}{heading}
        {lines(text).length > 0 && (
          <Rows>
            {lines(text).map((row) => {
              const [label, ...rest] = row.split('·').map((part) => part.trim())
              return <li key={row}><span>{label}</span>{rest.length > 0 && <span>{rest.join(' · ')}</span>}</li>
            })}
          </Rows>
        )}
        <Actions>{cta()}</Actions>
        {exit}
      </Body>
    )
  }

  const Root = mobile ? Sheet : Dialog
  const Surface = mobile ? SheetContent : DialogContent
  const closeProps = closeButtonProps(theme)
  return (
    <Root open={open && mounted} onOpenChange={handleOpenChange}>
      <Surface
        flush={!mobile}
        showCloseButton={mobile}
        size={key === 'appb' && panel ? SIZES.split : SIZES.single}
        data-site-modal={slot}
        // the focus starts on the modal, not on its first control: an announcement is not a form, and a ring on the close button at the first paint reads as a selection
        initialFocus={frame}
        onKeyDown={keepTabInside(frame)}
        {...(!title && { 'aria-label': eyebrow || modal.name || t('SITE_MODAL_LABEL', 'Notice') })}
      >
        <Frame $mobile={mobile} ref={frame} tabIndex={-1}>
          {/* a phone's sheet has the piece's own close, outside its scroll; a desktop's floats over the picture */}
          {!mobile && (
            <CloseSlot>
              <DialogClose render={<Button {...closeProps} {...(overMedia && { appearance: 'solid', color: 'neutral' })} aria-label={t('CLOSE', 'Close')} />}>
                <Icon name='closeMd' />
              </DialogClose>
            </CloseSlot>
          )}
          {content}
        </Frame>
      </Surface>
    </Root>
  )
}
