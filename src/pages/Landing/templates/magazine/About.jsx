import React from 'react'
import { usePageSections } from '~ui/hooks/usePageSections'
import { galleryPhotos, useStoreLanding } from '../../useStoreLanding'
import { LogoPlate } from '../shared/LogoPlate'
import { menuCounts, scheduleFacts, splitAbout, splitGallery } from './facts'
import { useText } from './parts'
import { useCount, useHoursRows, useList, useLocale, waysOf } from './useMagazine'
import { Band, Body, Lead, Services, StoryAside, StoryGrid, StoryPhoto, StoryText, Wrap } from './styles'

// With no text of its own, the presentation is written from the facts the store does have: how many dishes in how many
// parts of the menu, when it serves and how
const useFacts = ({ menu, business, services, hours }) => {
  const t = useText()
  const list = useList()
  const locale = useLocale()
  const count = useCount()
  const counts = menuCounts(menu)
  if (!counts.dishes) return ''
  const { single, everyDay, openDays } = scheduleFacts(hours.rows, hours.closed)
  const parts = [t('LANDING_MAGAZINE_FACTS', '_dishes_ across _sections_ of the menu', {
    dishes: count(counts.dishes, t('LANDING_DISH_COUNT_ONE', '_count_ dish'), t('LANDING_DISH_COUNT_OTHER', '_count_ dishes')),
    sections: count(counts.sections, t('LANDING_SECTION_COUNT_ONE', '_count_ section'), t('LANDING_SECTION_COUNT_OTHER', '_count_ sections'))
  })]
  if (single) {
    parts.push(t('LANDING_MAGAZINE_SERVED_FROM', 'served _days_ from _from_ until _to_', {
      days: everyDay ? t('LANDING_EVERY_DAY', 'every day') : hours.rows[0].days, from: single[0], to: single[1]
    }))
  } else if (openDays) {
    parts.push(count(openDays, t('LANDING_MAGAZINE_SERVED_DAYS_ONE', 'served _count_ day a week'), t('LANDING_MAGAZINE_SERVED_DAYS_OTHER', 'served _count_ days a week')))
  }
  const names = services.filter((service) => !service.time).map((service) => service.name.toLocaleLowerCase(locale))
  if (names.length && names.length === services.length) parts.push(t('LANDING_MAGAZINE_FOR', 'for _services_', { services: list(names) }))
  return `${parts.join(', ')}.`
}

/**
 * `about` of the magazine: the restaurant's presentation. With the store's "about" its first sentence is set large and
 * the rest follows; without it the presentation is written from the facts of the data (useFacts). Under it, the ways
 * to order (with their time, or alone when there is an "about"), and beside it the logo whole on its plate or a photo
 * of the food. Nothing to say: no section. `story` replaces the store's "about" (the brand home tells the brand's story,
 * FranchiseHome/useBrand).
 */
export const MagazineAbout = ({ store, story: brandStory }) => {
  const { business, menu, services } = useStoreLanding(store, ['menu', 'services'])
  const { isVisible } = usePageSections('landing')
  const hours = useHoursRows(business.data)
  const t = useText()
  const ways = waysOf(services.data, t)
  const data = business.data
  const { lead, rest } = splitAbout(brandStory ?? data?.about)
  const facts = useFacts({ menu: menu.data, business: data, services: ways, hours })
  // the brand's story stands without the store's data (the facts need it); without either there is nothing to say
  if (!lead && (!data || !facts)) return null

  const { story } = splitGallery(galleryPhotos(data).map((photo) => photo.file), { logo: data?.logo, aboutShown: isVisible('about') })
  const showWays = ways.length > 0 && (ways.some((way) => way.time) || !!lead)
  return (
    <Band id='landing-about' data-landing-section='about' aria-label={data?.name}>
      <Wrap>
        <StoryGrid>
          <StoryText $aside={!!(data?.logo || story)}>
            <Lead>{lead || facts}</Lead>
            {rest.map((paragraph, index) => <Body key={index}>{paragraph}</Body>)}
            {showWays && (
              <Services>
                {ways.map((way) => (
                  <div key={way.key}>
                    <dt>{way.name}</dt>
                    {way.time && <dd>{way.time}</dd>}
                  </div>
                ))}
              </Services>
            )}
          </StoryText>
          {data?.logo
            ? <StoryAside><LogoPlate logo={data.logo} name={data.name} kind='screen' /></StoryAside>
            : story && <StoryPhoto><img src={story} alt='' loading='lazy' decoding='async' /></StoryPhoto>}
        </StoryGrid>
      </Wrap>
    </Band>
  )
}
