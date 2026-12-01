import React, { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { HelmetTags } from '~/components/HelmetTags'
import settings from '~/config'
import { readChosenStore } from '~/utils/franchiseStore'
import { isPreorderAvailable } from '~/utils/preorder'
import { franchiseSlug, siteName } from '~/utils/siteSettings'
import { useSiteNavigation } from '~/utils/siteNavigation'
import { themeStorePath } from '~/utils/singleStore'
import { useConfig } from '~components/contexts/ConfigContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSite } from '~components/contexts/SiteContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Select } from '~ui/src/design-system/components/Select'
import { PageSections, sectionsToPaint } from '~ui/src/components/PageSections'
import { useStoreEntry } from '~ui/src/components/StoreSelector/useStoreSelector'
import { useLoadDeadline } from '~ui/src/hooks/useLoadDeadline'
import { goTo, jumpTo } from '../Landing/chrome/navigate'
import { removeLandingSsr } from '../Landing/ssrSwap'
import { fill } from '../Landing/sections/FranchiseHome/text'
import { useFranchiseStores, useMainStore } from '../Landing/useFranchiseStores'
import { useStoreLanding } from '../Landing/useStoreLanding'
import { ReadError } from '../Landing/templates/editorial/Frame'
import {
  Band, Block, Head, Hero, HeroImage, HeroIn, HeroLine, HeroTitle, TextLink, Title, TrayName, TrayPhoto, TrayPrice, Wrap
} from '../Landing/templates/editorial/styles'
import { cateringDishes } from '../Landing/templates/editorial/text'
import { LandingChrome } from '../CustomPage/View'
import { useCustomPage } from '../CustomPage/useCustomPage'
import { useLiveSections } from '../PageSections/useLiveSections'
import { CATERING_PAGE_SLUG, CATERING_PATH } from './cateringRoute'
import { Actions, Card, CardFoot, CardText, Crumbs, Grid, Note, Picker, Steps } from './styles'

const TRAYS_ID = 'catering-trays'
const MORE_ID = 'catering-quote'
// the forms that ask about an event: a contact form is not a quote
const QUOTE_FORMS = ['catering', 'event']

/**
 * The trays of the store the visitor orders from: the one they picked here, else the remembered one, else (the only one)
 * the franchise's single store. Until then the prices are the main store's, and adding asks for the store first.
 * Stores that take phone orders only are not offered.
 */
const useCateringStore = () => {
  const theme = useTheme()
  const franchise = franchiseSlug(theme, settings)
  const stores = useFranchiseStores()
  const main = useMainStore()
  const online = useMemo(() => (stores.data || []).filter((store) => store.online_ordering !== false), [stores.data])
  const [pickedId, setPickedId] = useState(null)
  const remembered = useMemo(() => readChosenStore(franchise), [franchise])
  const wanted = String(pickedId ?? remembered?.id)
  const chosen = online.find((store) => String(store.id) === wanted) || (online.length === 1 ? online[0] : null)
  const shown = chosen || online.find((store) => store.id === main.store) || online[0] || null
  return { franchise, stores, online, chosen, shown, pick: setPickedId }
}

const useCateringMenu = (store) => {
  const { business, menu, deals } = useStoreLanding(store, ['menu', 'deals'])
  const reads = [business, menu, deals]
  return {
    dishes: cateringDishes(menu.data, deals.data),
    loading: menu.loading || deals.loading,
    error: reads.find((read) => read.error)?.error || null,
    retry: () => reads.filter((read) => read.error).forEach((read) => read.retry())
  }
}

const TrayCard = ({ dish, onAdd }) => {
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const accent = !dish.image
  return (
    <Card $accent={accent} data-catering-dish={dish.id}>
      {!accent && <TrayPhoto><img src={dish.image} alt='' loading='lazy' decoding='async' /></TrayPhoto>}
      <CardText $accent={accent}>
        <TrayName>{dish.name}</TrayName>
        {dish.description && <p>{dish.description}</p>}
        <CardFoot>
          {Number.isFinite(Number(dish.price)) ? <TrayPrice $accent={accent}>{parsePrice(dish.price)}</TrayPrice> : <span />}
          <Button shape='icon' color={accent ? 'neutral' : 'inverse'} aria-label={`${t('ADD', 'Add')} ${dish.name}`} onClick={() => onAdd(dish)}>
            <Icon name='plusLg' aria-hidden='true' />
          </Button>
        </CardFoot>
      </CardText>
    </Card>
  )
}

/**
 * `/catering` of a franchise whose home is "Editorial" (implementation notes, the route is only registered there): the photo band,
 * how to order, the store's trays and packs with the price of its menu, and the sections of the site's "catering" custom
 * page (the quote form, the FAQ) when it has one. Nothing is written about servings, lead time or delivery: those are the
 * brand's to say, in that page. "Add" opens the dish on the chosen store's page, where the app's own product form adds it.
 */
export const CateringPage = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const [{ site }] = useSite()
  const [{ configs }] = useConfig()
  const [orderState] = useOrder()
  const { navigation } = useSiteNavigation()
  const { franchise, stores, online, chosen, shown, pick } = useCateringStore()
  const read = useCateringMenu(shown?.id ?? null)
  const entry = useStoreEntry({ stores: stores.data || [], franchise })
  const extra = useCustomPage(CATERING_PAGE_SLUG)
  const sections = extra.status === 'ready' ? sectionsToPaint(extra.page.sections) : []
  // the live sections' module loads when one needs it; the rest of the page does not wait for it
  const live = useLiveSections(sections)
  const hasQuote = sections.some((section) => section.type === 'form' && QUOTE_FORMS.includes(section.settings?.form_type))
  const [asked, setAsked] = useState(false)
  const picker = useRef(null)

  const waiting = stores.loading || (!!shown && read.loading)
  const { timedOut, restart } = useLoadDeadline(waiting, { label: 'catering_page' })
  const failed = stores.error || read.error
  const retry = () => { restart(); if (stores.error) stores.retry(); else read.retry() }
  const loading = waiting && !timedOut

  useLayoutEffect(() => { removeLandingSsr() }, [])

  const add = (dish) => {
    if (!chosen) {
      setAsked(true)
      const field = picker.current?.querySelector('button, [role="combobox"]')
      field?.scrollIntoView?.({ block: 'center' })
      field?.focus({ preventScroll: true })
      return
    }
    entry.enter(chosen, { product: dish })
  }

  // the band's photo is the dearest dish with one: the biggest tray of the menu
  const photo = read.dishes.filter((dish) => dish.image).sort((a, b) => Number(b.price) - Number(a.price))[0]?.image
  const title = t('CATERING_HERO_TITLE', 'Feed the whole crew')
  const nav = t('LANDING_EDITORIAL_NAV_CATERING', 'Catering')
  const preorder = isPreorderAvailable({ configs, orderType: orderState?.options?.type })
  const steps = [
    ...(online.length > 1 ? [{ name: t('CATERING_STEP_STORE_TITLE', 'Pick your store'), text: t('CATERING_STEP_STORE_TEXT', 'Choose the store closest to your party. Each store has its own menu and prices.') }] : []),
    { name: t('CATERING_STEP_TRAYS_TITLE', 'Choose the trays'), text: t('CATERING_STEP_TRAYS_TEXT', 'Add the trays and packs you need to your order.') },
    ...(preorder ? [{ name: t('CATERING_STEP_TIME_TITLE', 'Set the time'), text: t('CATERING_STEP_TIME_TEXT', 'Schedule your order for the day and hour you need.') }] : [])
  ]
  const menu = shown ? themeStorePath(theme, site, shown.slug) : null

  return (
    <>
      <HelmetTags
        page='catering'
        fullTitle
        helmetMetaTags={{ title: [nav, siteName(theme)].filter(Boolean).join(' · '), description: t('CATERING_PAGE_DESCRIPTION', 'Party trays and packs from your local store, with the prices of its menu.') }}
        canonicalUrl={`${typeof window === 'undefined' ? '' : window.location.origin}${CATERING_PATH}`}
      />
      <LandingChrome navigation={navigation}>
        <main data-doc-section='catering-page' data-layout='editorial'>
          <Hero as='div' $photo={!!photo}>
            {photo && <HeroImage src={photo} alt='' decoding='async' />}
            <HeroIn>
              <Crumbs aria-label={t('CUSTOM_PAGE_BREADCRUMB', 'Breadcrumb')}>
                <ol>
                  <li><a href='/' onClick={goTo(history, '/')}>{t('HOME', 'Home')}</a></li>
                  <li><span aria-current='page'>{nav}</span></li>
                </ol>
              </Crumbs>
              <HeroTitle>{title}</HeroTitle>
              <HeroLine>{t('CATERING_HERO_TEXT', 'Party trays and packs from your local store, ready to add to your order.')}</HeroLine>
              <Actions>
                <Button size='lg' nativeButton={false} render={<a href={`#${TRAYS_ID}`} onClick={jumpTo(TRAYS_ID)} />}>{t('CATERING_ORDER_TRAYS', 'Order party trays')}</Button>
                {hasQuote && <Button size='lg' color='neutral' nativeButton={false} render={<a href={`#${MORE_ID}`} onClick={jumpTo(MORE_ID)} />}>{t('CATERING_ASK_QUOTE', 'Ask for a quote')}</Button>}
              </Actions>
            </HeroIn>
          </Hero>
          <Band as='div'>
            <Wrap>
              <Steps $count={steps.length}>
                {steps.map((step, index) => (
                  <li key={step.name}><b aria-hidden='true'>{index + 1}</b><h2>{step.name}</h2><p>{step.text}</p></li>
                ))}
              </Steps>
            </Wrap>
          </Band>
          <Band id={TRAYS_ID} aria-labelledby='catering-trays-title' style={{ paddingTop: 0 }}>
            <Wrap>
              <Head>
                <Title id='catering-trays-title'>{t('CATERING_TRAYS_TITLE', 'Party trays and packs')}</Title>
                {menu && <TextLink href={menu} onClick={goTo(history, menu)}>{t('CATERING_FULL_MENU', 'See the full menu')}</TextLink>}
              </Head>
              {online.length > 1 && (
                <Picker ref={picker} data-catering-store=''>
                  <label id='catering-store-label'>{t('CATERING_STORE_LABEL', 'Your store')}</label>
                  <Select
                    aria-labelledby='catering-store-label'
                    options={online.map((store) => ({ value: String(store.id), content: store.name }))}
                    value={chosen ? String(chosen.id) : null}
                    placeholder={t('CATERING_STORE_PLACEHOLDER', 'Choose your store')}
                    // the new store's menu has the whole deadline, not what was left of the other's
                    onChange={(id) => { pick(id); setAsked(false); restart() }}
                  />
                  {asked && !chosen && <p role='alert'>{t('CATERING_STORE_FIRST', 'Choose your store to add this to your order.')}</p>}
                </Picker>
              )}
              {loading && <Grid aria-busy='true'>{[1, 2, 3, 4].map((key) => <Card key={key}><Block $ratio='4 / 5' /></Card>)}</Grid>}
              {!loading && !read.dishes.length && (failed || timedOut) && <ReadError retry={retry} />}
              {!loading && !read.dishes.length && !failed && !timedOut && (
                <p data-catering-empty=''>{t('CATERING_EMPTY', 'This store has no party trays online right now.')}</p>
              )}
              {!loading && read.dishes.length > 0 && (
                <>
                  <Grid>{read.dishes.map((dish) => <TrayCard key={dish.id} dish={dish} onAdd={add} />)}</Grid>
                  <Note data-catering-prices=''>{fill(t('CATERING_PRICES_NOTE', 'Prices from the menu of _store_. They can change by store.'), { store: shown.name })}</Note>
                </>
              )}
            </Wrap>
          </Band>
          {sections.length > 0 && live.ready && (
            <div id={MORE_ID}>
              <PageSections sections={sections} slug={CATERING_PAGE_SLUG} title={nav} />
            </div>
          )}
        </main>
      </LandingChrome>
      {entry.dialog}
    </>
  )
}

export default CateringPage
