import React, { useMemo } from 'react'
import { useHistory } from 'react-router-dom'
import { pointOf } from '~ui/src/components/StoreSelector/storeSelection'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { useLoadDeadline } from '~ui/src/hooks/useLoadDeadline'
import { goTo, jumpTo } from '../Landing/chrome/navigate'
import { useBrand } from '../Landing/sections/FranchiseHome'
import { cityOf } from '../Landing/sections/FranchiseHome/geo'
import { brandWord, fill } from '../Landing/sections/FranchiseHome/text'
import { useFranchiseStores } from '../Landing/useFranchiseStores'
import { ReadError, useMainRead } from '../Landing/templates/editorial/Frame'
import { useStoryPhoto } from '../Landing/templates/editorial/Story'
import { Band, Block, Head, Title, Wrap } from '../Landing/templates/editorial/styles'
import { citiesOf, menuTotal } from '../Landing/templates/editorial/text'
import { joinList } from '../Landing/templates/menu/text'
import { Actions } from '../Catering/styles'
import { ELSEWHERE, areaOf, areasOf } from '../Locations/counties'
import { DotMap } from '../Locations/editorial/View'
import { ExtraSections, Figures, FormBand, InnerFrame, PageHero, useExtraSections } from './Frame'
import { CONTACT_PATH, FRANCHISING_PATH } from './routes'
import { Aside, Markets, Process } from './styles'
import { foundedYear, splitForms, splitSteps } from './text'

const SLUG = FRANCHISING_PATH.slice(1)
const APPLY_ID = 'franchising-apply'
const PROCESS_ID = 'franchising-process'

/** Where the stores are, in words: by county (the table of Locations), else the cities their addresses say; '' with neither. */
const useMarketsText = (stores) => {
  const [{ language }, t] = useLanguage()
  const list = (items) => joinList(items, language?.code)
  const areas = areasOf(stores)
  if (areas.length) {
    const markets = areas.map(({ key, count, cities }) => {
      if (key !== ELSEWHERE) return fill(t('FRANCHISING_MARKET_COUNTY', '_count_ in _county_ County'), { count, county: key })
      // the cities are named only when every store counted here says one: "3 in Columbus" must not count a store elsewhere
      return stores.every((store) => areaOf(store) !== ELSEWHERE || cityOf(store.address))
        ? fill(t('FRANCHISING_MARKET_CITIES', '_count_ in _places_'), { count, places: list(cities) })
        : fill(t('FRANCHISING_MARKET_ELSEWHERE', '_count_ elsewhere'), { count })
    })
    return fill(t('FRANCHISING_MARKETS_TEXT', '_count_ stores today: _markets_.'), { count: stores.length, markets: list(markets) })
  }
  const places = citiesOf(stores)
  return places.length > 1 ? fill(t('STORY_TIMELINE_PLACES', 'In places like _places_.'), { places: list(places) }) : ''
}

const MarketsBand = ({ stores }) => {
  const [, t] = useLanguage()
  const text = useMarketsText(stores)
  // every store as one color: where it is, not whether it is open
  const dots = useMemo(() => stores.filter((store) => pointOf(store.location)).map((store) => ({ ...store, isOpen: true })), [stores])
  const ids = useMemo(() => new Set(dots.map((store) => store.id)), [dots])
  return (
    <Band aria-labelledby='franchising-markets-title' data-franchising-markets=''>
      <Wrap>
        <Markets $map={dots.length > 1}>
          {dots.length > 1 && <div><DotMap stores={dots} visibleIds={ids} onSelect={() => {}} legend={false} /></div>}
          <div>
            <Title id='franchising-markets-title'>{t('FRANCHISING_MARKETS_TITLE', 'Where we are today')}</Title>
            {text && <p>{text}</p>}
          </div>
        </Markets>
      </Wrap>
    </Band>
  )
}

const ProcessBand = ({ steps }) => {
  const [, t] = useLanguage()
  return (
    <Band id={PROCESS_ID} aria-labelledby='franchising-process-title'>
      <Wrap>
        <Head><Title id='franchising-process-title'>{t('FRANCHISING_PROCESS_TITLE', 'How it works')}</Title></Head>
        <Process $count={steps.length}>
          {steps.map((step, index) => (
            <li key={step.id}><b aria-hidden='true'>{index + 1}</b><h3>{step.title}</h3>{step.text && <p>{step.text}</p>}</li>
          ))}
        </Process>
      </Wrap>
    </Band>
  )
}

/**
 * `/franchising` of a franchise whose home is "Editorial" : the figures and the map of where it is today,
 * from the project's data. What only the brand can say (why join it, what it takes, the process, who gets an inquiry)
 * is the custom page "franchising": its sections in its order, the rich texts titled "<number>. <step>" as the process
 * and its form as the inquiry. Nothing of it is painted until that page has it.
 */
export const FranchisingPage = () => {
  const [, t] = useLanguage()
  const history = useHistory()
  const brand = useBrand()
  const stores = useFranchiseStores()
  const menu = useMainRead('menu')
  const photo = useStoryPhoto()
  const extra = useExtraSections(SLUG)
  const { forms, rest } = splitForms(extra.sections)
  const { before, steps, after } = splitSteps(rest)
  const { timedOut, restart } = useLoadDeadline(stores.loading, { label: 'franchising_page' })
  const list = stores.data || []
  const count = list.length
  const year = foundedYear(brand.story || brand.tagline)
  const menuItems = menuTotal(menu.data)
  const nav = t('FRANCHISING_NAV', 'Franchising')

  return (
    <InnerFrame slug={SLUG} nav={nav} description={t('FRANCHISING_PAGE_DESCRIPTION', 'Open your own store: where we are today and how to ask about it.')}>
      <PageHero
        nav={nav}
        photo={brand.cover || photo?.src}
        title={t('CONTACT_FRANCHISE_TITLE', 'Open your own store')}
        line={count > 1 ? fill(t('FRANCHISING_HERO_TEXT', '_count_ stores today. Bring _brand_ to your neighborhood.'), { count, brand: brandWord(t, brand.name) }) : ''}
      >
        <Actions>
          {forms.length > 0
            ? <Button size='lg' nativeButton={false} render={<a href={`#${APPLY_ID}`} onClick={jumpTo(APPLY_ID)} />}>{t('FRANCHISING_START', 'Start your application')}</Button>
            : <Button size='lg' nativeButton={false} render={<a href={CONTACT_PATH} />} onClick={goTo(history, CONTACT_PATH)}>{t('LANDING_EDITORIAL_CONTACT_US', 'Contact us')}</Button>}
          {steps.length > 0 && <Button size='lg' color='neutral' nativeButton={false} render={<a href={`#${PROCESS_ID}`} onClick={jumpTo(PROCESS_ID)} />}>{t('FRANCHISING_PROCESS_TITLE', 'How it works')}</Button>}
        </Actions>
      </PageHero>
      {stores.loading && !timedOut && <Band as='div' aria-busy='true'><Wrap><Block $ratio='6 / 1' /></Wrap></Band>}
      {(stores.error || (stores.loading && timedOut)) && <Band as='div'><Wrap><ReadError retry={() => { restart(); stores.retry() }} /></Wrap></Band>}
      <Figures
        contained
        items={[
          { value: year, text: t('STORY_FIGURE_YEAR', 'The year it started.') },
          { value: count > 1 ? count : null, text: t('STORY_FIGURE_STORES', 'Stores today.') },
          { value: menuItems || null, text: t('STORY_FIGURE_MENU', 'Items on the menu.') }
        ]}
      />
      <ExtraSections sections={before} error={extra.error} retry={extra.retry} slug={SLUG} title={nav} />
      {steps.length > 0 && <ProcessBand steps={steps} />}
      {after.length > 0 && <ExtraSections sections={after} slug={SLUG} title={nav} />}
      {count > 1 && <MarketsBand stores={list} />}
      {forms.length > 0 && (
        <FormBand id={APPLY_ID} tone='grey' labelledBy='franchising-apply-title' forms={forms} slug={SLUG} title={nav}>
          <Aside>
            <Title id='franchising-apply-title'>{t('FRANCHISING_APPLY_TITLE', 'Start the conversation')}</Title>
            <p>{t('FRANCHISING_APPLY_TEXT', 'Send us a few details about you and the area you have in mind.')}</p>
          </Aside>
        </FormBand>
      )}
    </InnerFrame>
  )
}

export default FranchisingPage
