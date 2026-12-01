import React, { useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { useLoadDeadline } from '~ui/src/hooks/useLoadDeadline'
import { LOCATIONS_PATH } from '../Locations/locationsRoutes'
import { goTo } from '../Landing/chrome/navigate'
import { useBrand } from '../Landing/sections/FranchiseHome'
import { fill } from '../Landing/sections/FranchiseHome/text'
import { useFranchiseStores } from '../Landing/useFranchiseStores'
import { ReadError, useMainRead } from '../Landing/templates/editorial/Frame'
import { useStoryPhoto } from '../Landing/templates/editorial/Story'
import {
  Band, Block, Head, HeroIn, HeroLine, Stamp, Story, StoryPhoto, StoryText, Title, Wrap
} from '../Landing/templates/editorial/styles'
import { citiesOf, menuTotal, paragraphs } from '../Landing/templates/editorial/text'
import { joinList } from '../Landing/templates/menu/text'
import { Actions, Crumbs } from '../Catering/styles'
import { ExtraSections, Figures, InnerFrame, useExtraSections } from './Frame'
import { FRANCHISING_PATH, STORY_PATH } from './routes'
import { PageBand, SinceTitle, Timeline } from './styles'
import { foundedYear, splitMilestones } from './text'

const SLUG = STORY_PATH.slice(1)

// the black band: "Since <year>" when the brand's story says its year, else the page's name
const StoryHero = ({ nav, year }) => {
  const [, t] = useLanguage()
  const history = useHistory()
  return (
    <PageBand as='div'>
      <HeroIn>
        <Crumbs aria-label={t('CUSTOM_PAGE_BREADCRUMB', 'Breadcrumb')}>
          <ol>
            <li><a href='/' onClick={goTo(history, '/')}>{t('HOME', 'Home')}</a></li>
            <li><span aria-current='page'>{nav}</span></li>
          </ol>
        </Crumbs>
        <SinceTitle>{year ? <>{t('STORY_SINCE', 'Since')} <span>{year}</span></> : nav}</SinceTitle>
        <HeroLine as='div'>
          <Button size='lg' color='neutral' nativeButton={false} render={<a href={LOCATIONS_PATH} />} onClick={goTo(history, LOCATIONS_PATH)}>
            {t('STORY_FIND_STORE', 'Find your store')}
          </Button>
        </HeroLine>
      </HeroIn>
    </PageBand>
  )
}

/** The brand's own words beside a photo of the main store (the home's), without a column for a photo that does not load. */
const Intro = ({ story, titled }) => {
  const [, t] = useLanguage()
  const picture = useStoryPhoto()
  const [failedSrc, setFailedSrc] = useState(null)
  const photo = picture && picture.src !== failedSrc ? picture : null
  const title = t('LANDING_EDITORIAL_STORY_TITLE', 'Our story')
  return (
    <Story aria-label={title} data-story-intro='' $photo={!!photo}>
      <StoryText>
        {titled && <Title>{title}</Title>}
        {paragraphs(story).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      </StoryText>
      {photo && (
        <StoryPhoto>
          <img src={photo.src} alt='' loading='lazy' decoding='async' onError={() => setFailedSrc(photo.src)} />
          {photo.stamp && <Stamp>{photo.stamp}</Stamp>}
        </StoryPhoto>
      )}
    </Story>
  )
}

/**
 * `/our-story` of a franchise whose home is "Editorial" : the brand's story with a photo, the custom page
 * "our-story" (its photos, texts and videos), the timeline and the figures. Only what the project knows is told: the
 * year the story says it started, the stores and the menu's items. Every other milestone is a rich text of that page
 * titled "<year> · <what>"; one nobody dated is not painted.
 */
export const OurStoryPage = () => {
  const [{ language }, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  // what the brand tells: its story, else the main store's short line
  const brand = useBrand()
  const stores = useFranchiseStores()
  const menu = useMainRead('menu')
  const extra = useExtraSections(SLUG)
  const { milestones, rest } = splitMilestones(extra.sections)
  const { timedOut, restart } = useLoadDeadline(brand.loading, { label: 'our_story_page' })
  const story = brand.story || brand.tagline
  const year = foundedYear(story)
  const count = stores.data?.length || 0
  const places = citiesOf(stores.data, 5)
  const nav = t('LANDING_EDITORIAL_STORY_TITLE', 'Our story')

  // the start the story tells (unless the page dates that year itself), the page's milestones and today
  const entries = [
    ...(year && !milestones.some((item) => item.year === year) ? [{ id: 'start', year, title: t('STORY_TIMELINE_START', 'Where it started') }] : []),
    ...milestones
  ].sort((a, b) => Number(a.year) - Number(b.year))
  const today = entries.length > 0 && count > 1
    ? {
        id: 'today',
        year: t('TODAY', 'Today'),
        title: fill(t('STORY_TIMELINE_STORES', '_count_ stores'), { count }),
        text: places.length > 1 ? fill(t('STORY_TIMELINE_PLACES', 'In places like _places_.'), { places: joinList(places, language?.code) }) : ''
      }
    : null
  const timeline = today ? [...entries, today] : entries
  const menuItems = menuTotal(menu.data)
  const order = menuPath(theme)

  return (
    <InnerFrame slug={SLUG} nav={nav} description={t('STORY_PAGE_DESCRIPTION', 'Where we come from and where we are today.')}>
      <StoryHero nav={nav} year={year} />
      {!story && brand.loading && !timedOut && <Band as='div' aria-busy='true'><Wrap><Block $ratio='4 / 1' /></Wrap></Band>}
      {/* without the stores there is no "today" nor their count, even with a story the site wrote */}
      {(stores.error || (!story && (brand.error || (brand.loading && timedOut)))) && (
        <Band as='div'><Wrap><ReadError retry={() => { restart(); if (stores.error) stores.retry(); else brand.retry?.() }} /></Wrap></Band>
      )}
      {!!story && <Intro story={story} titled={!!year} />}
      <ExtraSections sections={rest} error={extra.error} retry={extra.retry} slug={SLUG} title={nav} />
      {/* a timeline needs three entries to be one: fewer repeat what the hero and the figures say */}
      {timeline.length >= 3 && (
        <Band aria-labelledby='story-timeline-title' data-story-timeline=''>
          <Wrap>
            <Head><Title id='story-timeline-title'>{t('STORY_TIMELINE_TITLE', 'Along the way')}</Title></Head>
            <Timeline>
              {timeline.map((item) => (
                <li key={item.id}>
                  <b>{item.year}</b>
                  <div><h3>{item.title}</h3>{item.text && <p>{item.text}</p>}</div>
                </li>
              ))}
            </Timeline>
          </Wrap>
        </Band>
      )}
      {(year || count > 1 || menuItems > 0) && (
        <Band $tone='grey' aria-labelledby='story-figures-title'>
          <Wrap>
            <Head><Title id='story-figures-title'>{t('STORY_FIGURES_TITLE', 'By the numbers')}</Title></Head>
            <Figures
              items={[
                { value: year, text: t('STORY_FIGURE_YEAR', 'The year it started.') },
                { value: count > 1 ? count : null, text: t('STORY_FIGURE_STORES', 'Stores today.') },
                { value: menuItems || null, text: t('STORY_FIGURE_MENU', 'Items on the menu.') }
              ]}
            />
          </Wrap>
        </Band>
      )}
      <Band $tone='ink' aria-labelledby='story-cta-title'>
        <Wrap>
          <Head style={{ marginBottom: 0 }}>
            <Title id='story-cta-title'>{t('STORY_CTA_TITLE', 'Taste it for yourself')}</Title>
            <Actions>
              <Button size='lg' nativeButton={false} render={<a href={order} />} onClick={goTo(history, order)}>{t('ORDER_NOW', 'Order now')}</Button>
              <Button size='lg' color='neutral' nativeButton={false} render={<a href={FRANCHISING_PATH} />} onClick={goTo(history, FRANCHISING_PATH)}>{t('FRANCHISING_NAV', 'Franchising')}</Button>
            </Actions>
          </Head>
        </Wrap>
      </Band>
    </InnerFrame>
  )
}

export default OurStoryPage
