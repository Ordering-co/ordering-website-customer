import React from 'react'
import { useTheme } from 'styled-components'
import { themeVisible } from '~/utils/themeVisibility'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Rating } from '~ui/src/design-system/components/Rating'
import { useStoreLanding } from '../../useStoreLanding'
import { Band, Inner, Title } from './frameStyles'
import { ClassicSkeleton } from './Frame'
import { WIDE_RATIO } from './theme'
import { Average, Count, Quote, QuoteBy, QuoteText, Quotes, ReviewsGrid, Stars } from './galleryStyles'

const stars = (t, value) => t('STARS_OUT_OF_FIVE', '_NUMBER_ of 5 stars').replace('_NUMBER_', value)

// "12 Nov 2026", in the visitor's language
const reviewDate = (value, language) => {
  // the API's `2026-11-01 10:00:00` is UTC; a browser may not read that without the T and the Z
  const text = String(value || '').trim()
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(text) ? text : `${text.replace(' ', 'T')}Z`)
  if (Number.isNaN(date.getTime())) return ''
  try {
    return new Intl.DateTimeFormat(language || 'en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date)
  } catch {
    return ''
  }
}

/**
 * The store's rating on the side (the average large, its stars and how many reviews) and up to 3 recent ones of 4-5
 * stars with a comment (the best first), each with who and when; with the theme hiding the comments, only the rating
 * and the count. No reviews: no section.
 */
export const ClassicReviews = ({ store }) => {
  const { reviews } = useStoreLanding(store, ['reviews'])
  const [language, t] = useLanguage()
  const theme = useTheme()
  // visibility business.reviews.customer_comments, as on the store page: hidden, only the rating and the count
  const showQuotes = themeVisible(theme, 'business.reviews.customer_comments')
  if (reviews.loading) return <ClassicSkeleton name='reviews' items={3} ratio={WIDE_RATIO} />
  const data = reviews.data
  if (!data || !(data.count > 0)) return null

  const average = Math.round(data.average * 10) / 10
  return (
    <Band id='landing-reviews' data-landing-section='reviews' data-classic-band aria-labelledby='landing-reviews-title'>
      <Inner>
        <ReviewsGrid>
          <div>
            <Title id='landing-reviews-title'>{t('LANDING_REVIEWS_TITLE', 'What guests say')}</Title>
            <Average>{average.toFixed(1)}</Average>
            <Stars><Rating value={average} size='md' label={stars(t, average)} /></Stars>
            <Count>{t('LANDING_REVIEWS_COUNT', '_count_ reviews').replace('_count_', data.count)}</Count>
          </div>
          {showQuotes && data.recent.length > 0 && (
            <Quotes>
              {data.recent.map((review) => (
                <Quote key={review.id}>
                  <Rating value={review.rating} size='sm' label={stars(t, review.rating)} />
                  <QuoteText>{review.comment}</QuoteText>
                  <QuoteBy>
                    {review.author && <b>{review.author}</b>}
                    {reviewDate(review.createdAt, language?.language?.code) && <span>{reviewDate(review.createdAt, language?.language?.code)}</span>}
                  </QuoteBy>
                </Quote>
              ))}
            </Quotes>
          )}
        </ReviewsGrid>
      </Inner>
    </Band>
  )
}
