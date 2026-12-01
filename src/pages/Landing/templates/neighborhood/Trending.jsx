import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { goTo } from '../../chrome/navigate'
import { ReadError, Skeleton } from '../editorial/Frame'
import { hasPrice } from '../partyShoppe/text'
import { ArrowButtons, useCarousel } from '../shared/Carousel'
import { Section } from './Frame'
import { Arrows, Dish, DishPhoto, Track } from './styles'
import { useTrending } from './useTrending'

/**
 * `featured`, "Trending now": a row that scrolls sideways with the store's featured dishes that have a photo, each with its name, its
 * category and its price when it has one, leading to the order flow (the menu is the store's, which the visitor chooses there);
 * nothing is added to the cart from here. The row takes the keyboard's arrows and swipes; its previous and next buttons stop at
 * its ends and are not painted when everything fits. No dish with a photo: no section; loading is a bar of the same band; a failed
 * read, the message with a retry.
 */
export const NeighborhoodTrending = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const [{ parsePrice }] = useUtils()
  const { dishes, loading, error, retry } = useTrending()
  const row = useCarousel(dishes.length)

  if (loading) return <Skeleton name='featured' ratio='3 / 1' />
  const title = t('LANDING_NEIGHBORHOOD_TRENDING_TITLE', 'Trending now')
  if (error) return <Section name='featured' title={title}><ReadError retry={retry} /></Section>
  if (!dishes.length) return null

  const path = menuPath(theme)
  return (
    <Section name='featured' title={title} action={!row.fits && <ArrowButtons {...row.arrows} Box={Arrows} />}>
      <Track ref={row.ref} tabIndex={0} onScroll={row.onScroll} aria-label={t('LANDING_NEIGHBORHOOD_TRENDING_LABEL', 'Trending items')}>
        {dishes.map((dish) => (
          <Dish key={dish.id}>
            <a href={path} onClick={goTo(history, path)}>
              <DishPhoto><img src={dish.image} alt='' loading='lazy' decoding='async' /></DishPhoto>
              <h3>
                {dish.name}
                {(dish.kicker || hasPrice(dish)) && <small>{[dish.kicker, hasPrice(dish) ? parsePrice(dish.price) : ''].filter(Boolean).join(' · ')}</small>}
              </h3>
            </a>
          </Dish>
        ))}
      </Track>
    </Section>
  )
}
