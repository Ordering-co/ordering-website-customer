import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { goTo } from '../../chrome/navigate'
import { fill } from '../../sections/FranchiseHome/text'
import { ReadError, Skeleton, useCatering } from '../editorial/Frame'
import { ArrowButtons, useCarousel } from '../shared/Carousel'
import { Section } from './Frame'
import { Arrows, Card, CardBody, CardPhoto, Track } from './styles'
import { storiesOf } from './text'

/**
 * `menu`, "Featured": a row that scrolls sideways with a card for each of the first categories of the menu that have a photo (the
 * biggest first, those the catering shows left out): the photo of its lead dish, its name, the dish's own description (the menu's
 * words; with none, how many items the category has) and "See <category>", which leads to the order flow. Nothing is written here
 * and nothing is added to the cart. No category with a photo: no section; loading is a bar of the
 * same band; a failed read, the message with a retry.
 */
export const NeighborhoodFeatured = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const { menu, loading, grid } = useCatering()
  const stories = storiesOf(grid)
  const row = useCarousel(stories.length)

  if (loading) return <Skeleton name='menu' ratio='3 / 1' />
  const title = t('LANDING_NEIGHBORHOOD_FEATURED_TITLE', 'Featured')
  if (menu.error) return <Section name='menu' title={title}><ReadError retry={menu.retry} /></Section>
  if (!stories.length) return null

  const path = menuPath(theme)
  return (
    <Section name='menu' title={title} action={!row.fits && <ArrowButtons {...row.arrows} Box={Arrows} />}>
      <Track $grid ref={row.ref} tabIndex={0} onScroll={row.onScroll} aria-label={t('LANDING_NEIGHBORHOOD_FEATURED_LABEL', 'Featured categories')}>
        {stories.map((story, index) => {
          const mustard = false // every card alike: a mustard card every second one said nothing about the category
          return (
            <Card key={story.id} $mustard={mustard}>
              <CardPhoto><img src={story.image} alt='' loading='lazy' decoding='async' /></CardPhoto>
              <CardBody $mustard={mustard}>
                <h3>{story.name}</h3>
                <p>{story.text || (story.count === 1 ? t('LANDING_NEIGHBORHOOD_ITEM_ONE', '1 item') : fill(t('LANDING_NEIGHBORHOOD_ITEMS', '_count_ items'), { count: story.count }))}</p>
                <a href={path} onClick={goTo(history, path)}>{fill(t('LANDING_NEIGHBORHOOD_STORY_SEE', 'See _name_'), { name: story.name })}</a>
              </CardBody>
            </Card>
          )
        })}
      </Track>
    </Section>
  )
}
