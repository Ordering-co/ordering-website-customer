import React, { useEffect, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath, siteName } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Dot } from '~ui/src/design-system/components/Dot'
import { goTo } from '../../chrome/navigate'
import { useBrand } from '../../sections/FranchiseHome'
import { cityOf } from '../../sections/FranchiseHome/geo'
import { OffscreenTitle } from '../../sections/Hero/styles'
import { useStatusLine } from '../../sections/Locations'
import { LANDING_HERO_ID } from '../shared/PhoneOrderBar'
import { useOrderActions } from '../shared/useOrderActions'
import { ReadError, useMainRead } from '../editorial/Frame'
import { useTrending } from '../neighborhood/useTrending'
import { hasPrice, shopLabel } from '../partyShoppe/text'
import { useOrderStore } from '../partyShoppe/useOrderStore'
import { Frame, Greet, Hero, HeroGrid, HeroIn, HeroLine, HeroTitle, Pill, Plate, Stack, Sticker } from './styles'
import { daypartOf, leadDishOf } from './text'

// how often the greeting looks at the clock again: a page left open crosses noon and six (not a design value)
const CLOCK_MS = 60 * 1000

/**
 * The part of the visitor's day, from their own clock: null on the server and in the first render in the browser (the same markup),
 * then `morning`, `afternoon` or `evening`, checked again every minute.
 */
export const useDaypart = () => {
  const [hour, setHour] = useState(null)
  useEffect(() => {
    const read = () => setHour(new Date().getHours())
    read()
    const timer = setInterval(read, CLOCK_MS)
    return () => clearInterval(timer)
  }, [])
  return hour === null ? null : daypartOf(hour)
}

/**
 * `hero` of the Daypart home: the greeting for the visitor's part of the day ("Good afternoon, Troy": the city of the shop the order
 * starts at, else the brand's name; before the clock is read a plain "Welcome") with whether that shop is open, the brand's headline
 * as the page's only h1 in the display type, the lead dish's photo on a plate of color with its price on a sticker (the brand's cover
 * when no dish has a photo) and two buttons in a column: Order pickup and Order delivery, only the types the project takes, both to the store
 * selector with their type marked as the Hospitality home's hero does (a franchise of one store is entered directly). Loading is the plate's box; with nothing to say and the read failed, the message with
 * a retry.
 */
export const DaypartHero = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const [{ parsePrice }] = useUtils()
  const brand = useBrand()
  const menu = useMainRead('menu')
  const trending = useTrending()
  const { store } = useOrderStore()
  const statusOf = useStatusLine()
  const { entry, pickup, delivery } = useOrderActions()
  const daypart = useDaypart()
  // a photo that does not load leaves the plate with its color
  const [failed, setFailed] = useState('')

  if (brand.loading) {
    return (
      <Hero id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='daypart' aria-busy='true'>
        <OffscreenTitle>{siteName(theme)}</OffscreenTitle>
      </Hero>
    )
  }
  if (!brand.headline && brand.error) {
    return (
      <Hero id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='daypart'>
        <HeroIn><ReadError retry={brand.retry} /></HeroIn>
      </Hero>
    )
  }

  // the store's own featured dish with a photo, else the lead dish of its menu
  const dish = trending.dishes[0] || leadDishOf(menu.data)
  const photo = dish?.image || brand.cover
  const status = store ? statusOf(store) : null
  const place = cityOf(store?.address) || brand.name
  const greetings = {
    morning: t('LANDING_DAYPART_MORNING', 'Good morning'),
    afternoon: t('LANDING_DAYPART_AFTERNOON', 'Good afternoon'),
    evening: t('LANDING_DAYPART_EVENING', 'Good evening')
  }
  const greeting = [greetings[daypart] || t('LANDING_DAYPART_WELCOME', 'Welcome'), place].filter(Boolean).join(', ')
  const path = menuPath(theme)
  const buttons = [
    pickup && { key: 'pickup', label: t('LANDING_HOSPITALITY_ORDER_PICKUP', 'Order pickup'), ...pickup },
    delivery && { key: 'delivery', label: t('LANDING_HOSPITALITY_ORDER_DELIVERY', 'Order delivery'), ...delivery }
  ].filter(Boolean)
  // a project with no order type the page knows still has the way to order
  if (!buttons.length) buttons.push({ key: 'order', label: t('ORDER_NOW', 'Order now'), href: path, onClick: goTo(history, path) })

  return (
    <Hero id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='daypart' aria-labelledby='landing-hero-title'>
      <HeroIn>
        <Greet data-daypart={daypart || 'none'}>
          <span>{greeting}</span>
          {status && <Pill><Dot color={status.open ? 'success' : 'danger'} />{`${shopLabel(store)} · ${status.text}`}</Pill>}
        </Greet>
        <HeroGrid $solo={!photo}>
          <div>
            <HeroTitle id='landing-hero-title'>{brand.headline}</HeroTitle>
            {brand.tagline && <HeroLine>{brand.tagline}</HeroLine>}
            {/* the brand's words are there but the main store's read failed (its line and photo): say it, the buttons stay */}
            {brand.storeError && <ReadError retry={brand.retry} />}
            <Stack>
              {buttons.map(({ key, label, href, onClick }, index) => (
                <Button key={key} size='lg' fullWidth appearance={index ? 'outline' : undefined} nativeButton={false} render={<a href={href} />} onClick={onClick}>{label}</Button>
              ))}
            </Stack>
            {entry.dialog}
          </div>
          {photo && (
            <Plate>
              <Frame>{photo !== failed && <img src={photo} alt={dish?.name || ''} fetchPriority='high' decoding='async' onError={() => setFailed(photo)} />}</Frame>
              {dish && hasPrice(dish) && <Sticker>{parsePrice(dish.price)}</Sticker>}
            </Plate>
          )}
        </HeroGrid>
      </HeroIn>
    </Hero>
  )
}
