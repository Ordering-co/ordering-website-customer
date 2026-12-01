import React, { useMemo, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { readChosenStore } from '~/utils/franchiseStore'
import { franchiseSlug, siteSetting } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Select } from '~ui/src/design-system/components/Select'
import { isOnline, phoneOf, telHref } from '~ui/src/components/StoreSelector/storeSelection'
import { useLoadDeadline } from '~ui/src/hooks/useLoadDeadline'
import { CATERING_PATH } from '../Catering/cateringRoute'
import { locationPath } from '../Locations/locationsRoutes'
import { goTo } from '../Landing/chrome/navigate'
import { cityOf } from '../Landing/sections/FranchiseHome/geo'
import { fill } from '../Landing/sections/FranchiseHome/text'
import { resolveMainStore, useFranchiseStores } from '../Landing/useFranchiseStores'
import { useStoreHours } from '../Landing/templates/classic/hours'
import { ReadError, useMainRead } from '../Landing/templates/editorial/Frame'
import { Block, TextLink, Title } from '../Landing/templates/editorial/styles'
import { cateringDishes } from '../Landing/templates/editorial/text'
import { Contained, ExtraSections, FormBand, InnerFrame, PageHero, useExtraSections } from './Frame'
import { FRANCHISING_PATH } from './routes'
import { Aside, Big, Found, Way, Ways } from './styles'
import { lowestPrice, splitForms, storeOptions } from './text'

const SLUG = 'contact'

/** The chosen store: its address, its phone as a `tel:` link and today's hours in its own zone. */
const StoreCard = ({ store }) => {
  const [, t] = useLanguage()
  const history = useHistory()
  const { today } = useStoreHours(store)
  const tel = telHref(store)
  const status = today?.status
  const path = store.slug ? locationPath(store.slug) : null
  return (
    <Found data-contact-store={store.id}>
      <b>{store.name}</b>
      {store.address}
      {tel ? <a data-call='' href={tel}>{phoneOf(store)}</a> : phoneOf(store)}
      {status && <span>{[status.text, status.detail].filter(Boolean).join(' · ')}</span>}
      {today?.text && <span>{fill(t('CONTACT_TODAY_HOURS', 'Today: _hours_'), { hours: today.text })}</span>}
      {path && <span><TextLink href={path} onClick={goTo(history, path)}>{t('LOCATIONS_STORE_PAGE', 'Store page')}</TextLink></span>}
    </Found>
  )
}

/** "About an order": the franchise's stores; shown is the one the visitor picked here, else remembered, else the main one. */
const CallYourStore = ({ stores, mainStore }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const franchise = franchiseSlug(theme, settings)
  const list = stores.data || []
  const options = useMemo(() => storeOptions(stores.data, cityOf), [stores.data])
  const remembered = useMemo(() => readChosenStore(franchise), [franchise])
  const [picked, setPicked] = useState(null)
  const wanted = String(picked ?? remembered?.id)
  const shown = list.find((store) => String(store.id) === wanted) || mainStore
  const { timedOut, restart } = useLoadDeadline(stores.loading, { label: 'contact_page' })
  const retry = () => { restart(); stores.retry() }
  // with no phone to give there is nobody to ask the visitor to call
  if (!stores.loading && !stores.error && !list.some(phoneOf)) return null
  return (
    <Way aria-labelledby='contact-order-title'>
      <h2 id='contact-order-title'>{t('CONTACT_ORDER_TITLE', 'About an order')}</h2>
      <p>{t('CONTACT_ORDER_TEXT', 'Call the store that made it. They can fix it right away.')}</p>
      {stores.loading && !timedOut && <Block $ratio='5 / 1' aria-busy='true' />}
      {(stores.error || (stores.loading && timedOut)) && <ReadError retry={retry} />}
      {list.length > 1 && shown && (
        <Select
          fullWidth
          aria-label={t('CONTACT_STORE_LABEL', 'Your store')}
          options={options}
          value={String(shown.id)}
          onChange={setPicked}
        />
      )}
      {shown && <StoreCard store={shown} />}
    </Way>
  )
}

const LinkWay = ({ id, title, text, big, path, action }) => {
  const history = useHistory()
  return (
    <Way aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <p>{text}</p>
      {big && <Big>{big}</Big>}
      <Button nativeButton={false} render={<a href={path} />} onClick={goTo(history, path)}>{action}</Button>
    </Way>
  )
}

/** The main store's address, phone and week, as the API has them. */
const MainStore = ({ store }) => {
  const [, t] = useLanguage()
  const { rows } = useStoreHours(store)
  const tel = telHref(store)
  return (
    <dl data-contact-main=''>
      <div>
        <dt>{t('CONTACT_MAIN_STORE', 'Main store')}</dt>
        <dd>{store.name}{store.address && <span>{store.address}</span>}</dd>
      </div>
      {phoneOf(store) && (
        <div>
          <dt>{t('PHONE', 'Phone')}</dt>
          <dd>{tel ? <a href={tel}>{phoneOf(store)}</a> : phoneOf(store)}</dd>
        </div>
      )}
      {rows.length > 0 && (
        <div>
          <dt>{t('STORE_SELECTOR_HOURS', 'Hours')}</dt>
          <dd>{rows.map((row) => <span key={row.days}>{`${row.days}: ${row.hours}`}</span>)}</dd>
        </div>
      )}
    </dl>
  )
}

/**
 * `/contact` of a franchise whose home is "Editorial" : call your own store, the ways to catering and to the
 * franchise page, the main store and the custom page "contact": its form beside it and the rest (an FAQ…) under it.
 * Without a form there the page offers none: who gets a message and about what is the site's to set.
 */
export const ContactPage = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ parsePrice }] = useUtils()
  const stores = useFranchiseStores()
  const mainStore = resolveMainStore(siteSetting(theme, 'main_store'), stores.data)
  const menu = useMainRead('menu')
  const deals = useMainRead('deals')
  // the catering way only with trays to order: the main store's, in a franchise with a store that takes orders online
  const trays = cateringDishes(menu.data, deals.data)
  const catering = trays.length > 0 && !!stores.data?.some(isOnline)
  const from = lowestPrice(trays)
  const extra = useExtraSections(SLUG)
  const { forms, rest } = splitForms(extra.sections)
  const nav = t('CONTACT_NAV', 'Contact')
  const count = stores.data?.length || 0

  return (
    <InnerFrame slug={SLUG} nav={nav} description={t('CONTACT_PAGE_DESCRIPTION', 'Call your store or send us a message.')}>
      <PageHero nav={nav} title={t('CONTACT_HERO_TITLE', 'Talk to us')} line={t('CONTACT_HERO_TEXT', 'The fastest answer about an order is your store.')} />
      <Contained>
      <Ways>
        <CallYourStore stores={stores} mainStore={mainStore} />
        {catering && (
          <LinkWay
            id='contact-catering-title'
            title={t('CONTACT_CATERING_TITLE', 'Catering and party trays')}
            text={t('CONTACT_CATERING_TEXT', 'Ordering for a group? Pick your trays and packs online.')}
            big={from !== null && fill(t('CONTACT_CATERING_FROM', 'From _price_'), { price: parsePrice(from) })}
            path={CATERING_PATH}
            action={t('CONTACT_SEE_CATERING', 'See catering')}
          />
        )}
        <LinkWay
          id='contact-franchise-title'
          title={t('CONTACT_FRANCHISE_TITLE', 'Open your own store')}
          text={t('CONTACT_FRANCHISE_TEXT', 'Interested in opening a store? Start with the franchise page.')}
          big={count > 1 && fill(t('CONTACT_STORES_TODAY', '_count_ stores today'), { count })}
          path={FRANCHISING_PATH}
          action={t('FRANCHISING_NAV', 'Franchising')}
        />
      </Ways>
      </Contained>
      {(forms.length > 0 || mainStore) && (
        <FormBand id='contact-message' labelledBy='contact-message-title' forms={forms} slug={SLUG} title={nav}>
          <Aside $alone={forms.length === 0}>
            <Title id='contact-message-title'>
              {forms.length > 0 ? t('CONTACT_MESSAGE_TITLE', 'Send us a message') : t('CONTACT_VISIT_TITLE', 'Our main store')}
            </Title>
            {forms.length > 0 && <p>{t('CONTACT_MESSAGE_TEXT', 'Comments, ideas or questions: write to us.')}</p>}
            {mainStore && <MainStore store={mainStore} />}
          </Aside>
        </FormBand>
      )}
      <ExtraSections sections={rest} error={extra.error} retry={extra.retry} slug={SLUG} title={nav} />
    </InnerFrame>
  )
}

export default ContactPage
