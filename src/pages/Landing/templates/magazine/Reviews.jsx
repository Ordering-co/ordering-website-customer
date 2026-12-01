import React from 'react'
import { useTheme } from 'styled-components'
import { themeVisible } from '~/utils/themeVisibility'
import { Rating } from '~ui/src/design-system/components/Rating'
import { useStoreLanding } from '../../useStoreLanding'
import { useText } from './parts'
import { useCount, useLocale } from './useMagazine'
import { Band, Headline, Muted, MoreQuotes, Quote, ReviewsGrid, ReviewsHead, ReviewsQuotes, Wrap } from './styles'

// "2026-11-03 10:00:00" as "3 Nov" in the language of the page; '' when it is not a date
const shortDate = (createdAt, locale) => {
  const date = new Date(String(createdAt || '').replace(' ', 'T'))
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(date)
}

/** `reviews` of the magazine: the rating and the best quote set large, the next two under it. No reviews: no section. */
export const MagazineReviews = ({ store }) => {
  const t = useText()
  const locale = useLocale()
  const count = useCount()
  const { reviews } = useStoreLanding(store, ['reviews'])
  const theme = useTheme()
  const data = reviews.data
  // visibility business.reviews.customer_comments, as on the store page: hidden, only the rating and the count
  const showQuotes = themeVisible(theme, 'business.reviews.customer_comments')
  if (!data || !(data.count > 0) || (showQuotes && !data.recent?.length)) return null

  const average = Math.round(data.average * 10) / 10
  const stars = (value) => t('STARS_OUT_OF_FIVE', '_NUMBER_ of 5 stars', { NUMBER: value })
  const [first, ...more] = data.recent || []
  const quote = (review, lead) => {
    const caption = [review.author, shortDate(review.createdAt, locale)].filter(Boolean).join(', ')
    return (
      <Quote key={review.id} data-lead={lead || undefined}>
        <Rating value={review.rating} size='sm' label={stars(review.rating)} />
        <blockquote><p>{review.comment}</p></blockquote>
        {caption && <figcaption>{caption}</figcaption>}
      </Quote>
    )
  }
  return (
    <Band id='landing-reviews' data-landing-section='reviews' aria-labelledby='landing-reviews-title'>
      <Wrap>
        <ReviewsGrid>
          <ReviewsHead>
            <Headline id='landing-reviews-title'>{t('REVIEWS', 'Reviews')}</Headline>
            <Muted>{count(data.count, t('LANDING_MAGAZINE_RATED_ONE', 'Rated _average_ out of 5 from _count_ review'), t('LANDING_MAGAZINE_RATED_OTHER', 'Rated _average_ out of 5 from _count_ reviews')).replace('_average_', () => average.toFixed(1))}</Muted>
          </ReviewsHead>
          {showQuotes && (
            <ReviewsQuotes>
              {quote(first, true)}
              {more.length > 0 && <MoreQuotes>{more.slice(0, 2).map((review) => quote(review))}</MoreQuotes>}
            </ReviewsQuotes>
          )}
        </ReviewsGrid>
      </Wrap>
    </Band>
  )
}
