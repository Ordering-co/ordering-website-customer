import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import { useHistory } from 'react-router-dom'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Icon } from '~ui/src/design-system/components/Icon'
import { menuPath, siteName } from '~/utils/siteSettings'
import { jumpTo, goTo } from '../../chrome/navigate'
import { useStoreLanding } from '../../useStoreLanding'
import { OffscreenTitle } from '../../sections/Hero/styles'
import { ErrorBox, SkeletonBlock } from '../../sections/shared/styles'
import { useFranchiseStores } from '../../useFranchiseStores'
import { LandingHeroMedia } from '../shared/LandingHeroMedia'
import { landingHeroMedia } from '../shared/heroMedia'
import { LANDING_HERO_ID } from '../shared/PhoneOrderBar'
import { StartOrder } from './StartOrder'
import { StatusLine } from './StatusLine'
import { heroMedia } from './settings'
import { aboutTime, cuisineLine, orderWays } from './text'
import { useHours } from './useHours'
import { Board, BoardItem, HeroCopy, HeroGrid, HeroLine, HeroMedia, HeroMeta, HeroRoot, HeroText, HeroTitle, Help, Modes, OrderPanel, Tag, TagName, TagPrice, TileLink, TilePhoto } from './styles'

// The header photo's box: a wide photo is not cut by it and a tall one only loses its top and bottom
const PHOTO_RATIO = '5 / 4'
// A board is one row of three dishes or, with six, a lead dish of 2 x 2 and four more
const BOARD_SIZES = [6, 3]

const boardTiles = (dishes) => {
  const size = BOARD_SIZES.find((n) => dishes.length >= n)
  return size ? dishes.slice(0, size) : []
}

// the first tiles are what the page paints first; the rest loads as it comes near
const EAGER_TILES = 3

const Tile = ({ dish, lead, eager, onFail }) => {
  const theme = useTheme()
  const history = useHistory()
  const [{ parsePrice }] = useUtils()
  const path = menuPath(theme)
  return (
    <BoardItem $lead={lead}>
      <TileLink href={path} onClick={goTo(history, path)}>
        <TilePhoto><img src={dish.image} alt='' loading={eager ? 'eager' : 'lazy'} decoding='async' onError={() => onFail(dish.id)} /></TilePhoto>
        <Tag>
          <TagName><span>{dish.name}</span></TagName>
          {Number.isFinite(Number(dish.price)) && <TagPrice>{parsePrice(dish.price)}</TagPrice>}
        </Tag>
      </TileLink>
    </BoardItem>
  )
}

// While the dishes load the board keeps its place: a row of empty squares of the page's surface
const BoardSkeleton = () => (
  <Board aria-hidden='true'>
    {[0, 1, 2].map((index) => <BoardItem key={index} />)}
  </Board>
)

// Delivery, Pickup and Eat in: only the ways the store has, with a help line for each; the choice goes to the order
const OrderChoice = ({ services, status, t }) => {
  const modes = orderWays(services, t)
  const [picked, setPicked] = useState(null)
  const current = modes.find((mode) => mode.key === picked) || modes[0]
  const minutes = current?.time ? aboutTime(current.time, t) : ''

  return (
    <OrderPanel data-landing-order-panel=''>
      {status && <StatusLine status={status} />}
      {modes.length > 1 && (
        <Modes role='group' aria-label={t('LANDING_ORDER_CHOICE', 'How do you want your order?')}>
          {modes.map((mode) => (
            <Chip
              key={mode.key}
              variant='content'
              size='lg'
              selected={mode.key === current.key}
              onClick={() => setPicked(mode.key)}
            >
              <Icon name={mode.icon} size='md' />
              {mode.label}
            </Chip>
          ))}
        </Modes>
      )}
      {current && <Help>{modes.length === 1 && <b>{current.label}. </b>}{[current.help, minutes].filter(Boolean).join('. ')}.</Help>}
      <StartOrder orderType={current?.key} size='lg' fullWidth>{t('LANDING_START_ORDER', 'Start your order')}</StartOrder>
    </OrderPanel>
  )
}

/**
 * The hero of the design "The menu first": the name (the page's only h1), the kind of food read from the menu's categories,
 * the address, whether the store is open, the way to order (Delivery, Pickup, Eat in: only those the store has, then
 * "Start your order", which opens the menu with that type) and, beside them, a board of dishes with their price or the
 * store's header photo (`components.landing.base.menu_hero_media`). The photo is a block of its own, with no text over it.
 * A franchise has no single address nor ways to order from the brand: it asks for a location (the section of
 * its locations) and "Start your order" opens the franchise's own list. Like the classic hero it is the one section
 * that shows its error, with a retry, and while it loads the site's name is the h1.
 * @param {object} props
 * @param {number|string} [props.store] the store's id or slug (a franchise's main store)
 * @param {boolean} [props.loading] the franchise is still finding its main store
 * @param {Error} [props.error] the franchise could not find it
 * @param {Function} [props.retry]
 * @param {boolean} [props.franchise]
 */
export const MenuHero = ({ store, loading = false, error = null, retry, franchise = false }) => {
  const theme = useTheme()
  const [{ language }, t] = useLanguage()
  const { isVisible } = usePageSections('landing')
  const media = heroMedia(theme)
  const landing = useStoreLanding(store, ['business', 'services', 'reviews', 'menu', ...(media === 'menu_board' ? ['featured'] : [])])
  const business = store ? landing.business : { data: null, loading: !error && loading, error, retry }
  const hours = useHours(business.data)
  const franchiseStores = useFranchiseStores()
  // a header photo or a dish that does not load leaves the hero without that media: the layout closes up
  const [failedPhoto, setFailedPhoto] = useState(null)
  const [failedDishes, setFailedDishes] = useState([])
  const title = siteName(theme)
  if (!store && !loading && !error) return null

  if (business.loading) {
    return (
      <HeroRoot id={LANDING_HERO_ID} data-landing-section='hero' aria-busy='true'>
        <HeroGrid $solo>
          {title && <OffscreenTitle>{title}</OffscreenTitle>}
          <SkeletonBlock aria-hidden='true' $tone='alt' $width='60%' />
          <SkeletonBlock aria-hidden='true' $tone='alt' $width='80%' />
          <SkeletonBlock aria-hidden='true' $tone='alt' $ratio='3 / 1' />
        </HeroGrid>
      </HeroRoot>
    )
  }
  if (business.error || !business.data) {
    return (
      <HeroRoot id={LANDING_HERO_ID} data-landing-section='hero'>
        <HeroGrid $solo>
          {title && <HeroTitle>{title}</HeroTitle>}
          <ErrorBox role='alert'>
            <p>{t('LANDING_LOAD_ERROR', 'We could not load this restaurant.')}</p>
            <Button type='button' onClick={business.retry}>{t('RETRY', 'Retry')}</Button>
          </ErrorBox>
        </HeroGrid>
      </HeroRoot>
    )
  }

  const { name, description, address, header } = business.data
  // the kind of food: the first categories of the menu, as the menu lists them; the store's own description when the menu has none
  const cuisine = cuisineLine(landing.menu.data, language?.code)
  // while the menu loads the line keeps its height (an empty line), so nothing moves when the categories arrive
  const lineLoading = !cuisine && landing.menu.loading
  const line = cuisine || (lineLoading ? '\u200b' : description)
  const reviews = landing.reviews.data
  const rating = reviews?.count > 0
    ? t('LANDING_RATING_SUMMARY', '_rating_ from _count_ reviews').replace('_rating_', reviews.average.toFixed(1)).replace('_count_', reviews.count)
    : ''

  const { style, photo: heroPhoto, slides, video } = landingHeroMedia(theme, header)
  const useBoard = style === 'image' && media === 'menu_board'
  const dishes = useBoard ? (landing.featured.data || []).filter((dish) => dish.image && !failedDishes.includes(dish.id)) : []
  const tiles = boardTiles(dishes)
  const waiting = useBoard && landing.featured.loading
  const photo = (!!video || (!!heroPhoto && heroPhoto !== failedPhoto)) && !tiles.length && !waiting
  const hasMedia = tiles.length > 0 || waiting || photo
  const chooseLocation = franchise && isVisible('locations') && (franchiseStores.loading || franchiseStores.data?.length > 0)
  const hasMeta = franchise ? chooseLocation || !!rating : !!address || !!rating

  return (
    <HeroRoot id={LANDING_HERO_ID} data-landing-section='hero' aria-labelledby='landing-hero-title'>
      <HeroGrid $solo={!hasMedia}>
        <HeroCopy>
          <HeroText>
            <HeroTitle id='landing-hero-title'>{name}</HeroTitle>
            {line && <HeroLine aria-hidden={lineLoading || undefined}>{line}</HeroLine>}
            {hasMeta && (
              <HeroMeta>
                {franchise
                  ? chooseLocation && (
                    <li>
                      <Icon name='mapMarker' size='md' />
                      <Button appearance='link' nativeButton={false} render={<a href='#landing-locations' />} onClick={jumpTo('landing-locations')}>
                        {t('LANDING_CHOOSE_LOCATION', 'Choose your location')}
                      </Button>
                    </li>
                  )
                  : address && <li><Icon name='mapMarker' size='md' /><span>{address}</span></li>}
                {rating && <li><Icon name='starFilled' size='md' /><span>{rating}</span></li>}
              </HeroMeta>
            )}
          </HeroText>
          {franchise
            ? (
              <OrderPanel data-landing-order-panel=''>
                <StartOrder size='lg' fullWidth>{t('LANDING_START_ORDER', 'Start your order')}</StartOrder>
              </OrderPanel>
              )
            : <OrderChoice services={landing.services.data} status={hours.status} t={t} />}
        </HeroCopy>
        {hasMedia && (
          <HeroMedia data-landing-hero-media={tiles.length ? 'board' : photo ? 'photo' : 'loading'}>
            {tiles.length > 0 && (
              <Board aria-label={t('LANDING_BOARD_LABEL', 'Dishes from the menu')}>
                {tiles.map((dish, index) => (
                  <Tile key={dish.id} dish={dish} lead={tiles.length === 6 && index === 0} eager={index < EAGER_TILES} onFail={(id) => setFailedDishes((failed) => [...failed, id])} />
                ))}
              </Board>
            )}
            {waiting && <BoardSkeleton />}
            {photo && (
              <LandingHeroMedia
                photo={heroPhoto} mediaStyle={style} slides={slides} video={video}
                fallbackPhoto={style !== 'image' ? header : undefined}
                ratio={PHOTO_RATIO} eager onFail={() => setFailedPhoto(heroPhoto)}
              />
            )}
          </HeroMedia>
        )}
      </HeroGrid>
    </HeroRoot>
  )
}
