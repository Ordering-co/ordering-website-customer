import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import { useUtils } from '~components/contexts/UtilsContext'
import { siteName } from '~/utils/siteSettings'
import { usePageSections } from '~ui/hooks/usePageSections'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { useStoreLanding } from '../../useStoreLanding'
import { jumpTo } from '../../chrome/navigate'
import { landingHeroMedia } from '../shared/heroMedia'
import { LANDING_HERO_ID } from '../shared/PhoneOrderBar'
import { OrderLink } from '../../sections/shared/OrderLink'
import { ErrorBox } from '../../sections/shared/styles'
import { cityOf, clip, dishName, kitchenSections, nativeLang, usableDescription } from './facts'
import { NamePlate, StatusLine, useCapital, useText } from './parts'
import { useCoverDishes, useList, useLocale, useMagazineSetting, useStoreStatus, useTicker } from './useMagazine'
import { themeMotionEnabled } from '~/utils/themeMotion'
import {
  Band, Buttons, CoverGrid, CoverIntro, CoverMedia, CoverSide, Deck, HeadlineLink, HeadlineName, HeadlineNumber, Headlines, NativeSmall, Price,
  SkeletonBlock, Ticker, TickerControl, TickerItem, TickerList, TickerName, TickerNative, TickerTrack, Wrap
} from './styles'

/**
 * The strip of dish names under the cover: one dish of each part of the menu in turn, in the heading font, sliding
 * across the page. It stops with the pause control (a toggle with its pause and play glyphs, reachable and operable with
 * the keyboard; it keeps one accessible name and says its state with `aria-pressed`), also on hover, and while the focus
 * is inside the track itself, never for the control's own focus: after Play the strip has to move on) and stands still
 * when the system asks for less movement, or the theme turns motion off (then the control goes away: there is
 * nothing to stop). `components.landing.base.magazine_dish_ticker` turns the strip off.
 */
const DishTicker = ({ store }) => {
  const t = useText()
  const locale = useLocale()
  const theme = useTheme()
  const enabled = useMagazineSetting('magazine_dish_ticker') !== false
  // a theme that turns motion off has nothing to stop: the strip stands still and has no control
  const moves = themeMotionEnabled(theme)
  const dishes = useTicker(store)
  const [paused, setPaused] = useState(false)
  if (!enabled || !dishes.length) return null
  const items = dishes.map((dish) => {
    const { title, native } = dishName(dish.name)
    return (
      <TickerItem key={dish.id ?? dish.name}>
        <TickerName>{title}</TickerName>
        {native && <TickerNative lang={nativeLang(native, locale) || undefined}>{native}</TickerNative>}
      </TickerItem>
    )
  })
  return (
    <Ticker aria-label={t('LANDING_TICKER_LABEL', 'Dishes on the menu')} data-paused={paused} data-landing-section='ticker'>
      <TickerTrack $count={dishes.length}>
        <TickerList>{items}</TickerList>
        <TickerList aria-hidden='true'>{items}</TickerList>
      </TickerTrack>
      {moves && (
        <TickerControl>
          <Button
            appearance='plain'
            shape='icon'
            type='button'
            aria-pressed={paused}
            aria-label={t('LANDING_TICKER_PAUSE', 'Pause the moving dish names')}
            onClick={() => setPaused((value) => !value)}
          >
            <Icon name={paused ? 'play' : 'pause'} size='md' />
          </Button>
        </TickerControl>
      )}
    </Ticker>
  )
}

// the sentence under the name is as long as a deck: a longer description is cut at a word
const DECK_MAX = 160

// the sentence under the name when the store has no (usable) description: what its kitchen cooks and where
const useDeck = (business, menu) => {
  const t = useText()
  const list = useList()
  const capital = useCapital()
  const description = clip(usableDescription(business?.description), DECK_MAX)
  if (description) return description
  const sections = kitchenSections(menu)
  if (!sections.length) return ''
  const city = cityOf(business?.address, business?.location?.zipcode)
  const kitchen = capital(list(sections))
  return city ? t('LANDING_MAGAZINE_KITCHEN_IN', '_sections_ in _city_.', { sections: kitchen, city }) : `${kitchen}.`
}

const Cover = ({ store, error, retry }) => {
  // the photo that does not load closes its column up
  const [failedPhoto, setFailedPhoto] = useState(null)
  const t = useText()
  const locale = useLocale()
  const theme = useTheme()
  const [{ parsePrice }] = useUtils()
  const { isVisible } = usePageSections('landing')
  const { business, menu } = useStoreLanding(store, ['menu'])
  const { dishes } = useCoverDishes(store)
  const data = business.data
  const status = useStoreStatus(data)
  const deck = useDeck(data, menu.data)
  const name = data?.name || siteName(theme)

  if (error || (store && business.error)) {
    return (
      <Band id={LANDING_HERO_ID} data-landing-section='hero' $flush>
        <Wrap>
          {name && <NamePlate name={name} />}
          <ErrorBox role='alert'>
            <p>{t('LANDING_LOAD_ERROR', 'We could not load this restaurant.')}</p>
            <Button type='button' onClick={error ? retry : business.retry}>{t('RETRY', 'Retry')}</Button>
          </ErrorBox>
        </Wrap>
      </Band>
    )
  }
  if (!store || business.loading || !data) {
    return (
      <Band id={LANDING_HERO_ID} data-landing-section='hero' aria-busy='true' $flush>
        <Wrap>
          {name ? <NamePlate name={name} /> : <SkeletonBlock $width='60%' />}
          <SkeletonBlock $tall />
        </Wrap>
      </Band>
    )
  }

  const { style, photo, slides, video } = landingHeroMedia(theme, data.header)
  const hasMedia = !!video || (!!photo && photo !== failedPhoto)
  const open = status ? status.open : data.open !== false
  const headlines = isVisible('featured') ? dishes : []
  return (
    <Band id={LANDING_HERO_ID} data-landing-section='hero' aria-label={data.name} $flush>
      <Wrap>
        <NamePlate name={data.name} />
        <CoverGrid>
          {hasMedia && (
            <CoverMedia
              photo={photo} mediaStyle={style} slides={slides} video={video}
              fallbackPhoto={style !== 'image' ? data.header : undefined}
              ratio='5 / 4' eager onFail={() => setFailedPhoto(photo)}
            />
          )}
          <CoverSide $photo={hasMedia}>
            <CoverIntro>
              <StatusLine status={status} />
              {deck && <Deck>{deck}</Deck>}
              <Buttons>
                <OrderLink size='lg'>{open ? t('ORDER_NOW', 'Order now') : t('LANDING_SEE_THE_MENU', 'See the menu')}</OrderLink>
                {open && isVisible('menu') && menu.data?.length > 0 && (
                  <Button size='lg' appearance='outline' color='neutral' nativeButton={false} render={<a href='#landing-menu' />} onClick={jumpTo('landing-menu')}>
                    {t('LANDING_BROWSE_MENU', 'Browse the menu')}
                  </Button>
                )}
              </Buttons>
            </CoverIntro>
            {headlines.length > 0 && (
              <Headlines aria-label={t('LANDING_MAGAZINE_HEADLINES', 'Featured dishes')}>
                {headlines.map((dish, index) => {
                  const { title, native } = dishName(dish.name)
                  const id = `landing-feature-${index + 1}`
                  return (
                    <li key={dish.id ?? dish.name}>
                      <HeadlineLink href={`#${id}`} onClick={jumpTo(id)}>
                        <HeadlineNumber aria-hidden='true'>{String(index + 1).padStart(2, '0')}</HeadlineNumber>
                        <HeadlineName data-name=''>
                          {title}
                          {native && <NativeSmall lang={nativeLang(native, locale) || undefined}>{native}</NativeSmall>}
                        </HeadlineName>
                        {Number(dish.price) > 0 && <Price>{parsePrice(dish.price)}</Price>}
                      </HeadlineLink>
                    </li>
                  )
                })}
              </Headlines>
            )}
          </CoverSide>
        </CoverGrid>
      </Wrap>
    </Band>
  )
}

/**
 * `hero` of the magazine: the name across the whole measure (the page's h1), the store's state, a sentence, the way to
 * order, the headlines of the four dishes the features tell (01 to 04, each links to its feature) and, under the
 * cover, the strip of dish names. `store` is null while a franchise looks for its main store (`loading`, or `error`
 * with its `retry`).
 */
export const MagazineHero = ({ store, loading = false, error = null, retry }) => {
  if (!store && !loading && !error) return null
  return (
    <>
      <Cover store={store} error={error} retry={retry} />
      {store && <DishTicker store={store} />}
    </>
  )
}
