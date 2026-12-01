import React, { useEffect, useRef, useState } from 'react'
import moment from 'moment'
import { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import {
  BusinessReviewsContainer,
  ReviewOf,
  Content,
  Review,
  SkeletonContainer,
  ReviewsHeaderWrapper,
  ReviewsProgressWrapper,
  ReviewsProgressContent,
  ReviewsRatingTargets,
  ReviewsMarkPoint,
  ReviewTime,
  ReviewItemContent,
  ReviewAuthor,
  SearchContainer,
  ReviewStars,
  RatingsLink
} from './styles'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'

import { BusinessReviews as BusinessReviewController } from '~components/components/BusinessReviews'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useApi } from '~components/contexts/ApiContext'
import { read } from '~/pages/Landing/landingReads'
import { reviewAuthor, reviewAuthorFromName } from '~ui/src/utils/reviewAuthor'

import { SearchField } from '~ui/src/components/SearchScreen'
import { matchesTerm } from '~ui/src/components/SearchScreen/match'
import { Avatar } from '~ui/src/design-system/components/Avatar'
import { Icon } from '~ui/src/design-system/components/Icon'
import { themeVisible } from '~/utils/themeVisibility'
import { ProgressBar } from '~ui/src/styles/Progress'
import { Rating } from '~ui/src/design-system/components/Rating'
import { ModalHeading } from '~ui/src/components/Overlay/ModalHeading'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'

// The cards of the page: the best reviews that say something (a rating alone has no card)
const FEATURED_REVIEWS = 3
const commentOf = (review) => String(review?.comment || '').trim()

// the business payload names no reviewer; the public list of its reviews does, as `author_name` ("Name L.",
// reduced by the API, a visitor's read no longer carries the last name). A failed read just leaves no author.
// One read per block: the dialog opened from it gets the result by prop (`authors`).
const useReviewAuthors = ({ businessId, enabled }) => {
  const [ordering] = useApi()
  const [authors, setAuthors] = useState({})
  const asked = useRef(false)
  useEffect(() => {
    if (!enabled || asked.current || !businessId || !ordering?.root) return
    asked.current = true
    read(ordering, `business/${businessId}/reviews?params=id,author_name&orderBy=-created_at&page=1&page_size=100`)
      .then((list) => setAuthors(Object.fromEntries((list || []).map((review) => [review.id, String(review.author_name ?? '').trim()]).filter(([, author]) => author))))
      .catch(() => {})
  }, [businessId, enabled, ordering?.root])
  return authors
}

export const BusinessReviewsUI = (props) => {
  const { stars, reviewsCount, reviewsList, handleClickOption, onChangeReview, isColumnMode } = props
  const [, t] = useLanguage()
  const theme = useTheme()

  const [isModalOpen, setIsModalOpen] = useState(false)

  // the search of the comments opens its own screen : the list narrows when it is sent, '' from the X
  const [query, setQuery] = useState('')
  const handleSearch = (term) => {
    setQuery(term || '')
    onChangeReview(term || '')
  }
  // the rating the ranking filters by: a second click on it shows them all
  const [ratingSelected, setRatingSelected] = useState(null)
  const handleClickRaiting = (raiting) => {
    if (!raiting) return
    const next = ratingSelected === raiting ? null : raiting
    setRatingSelected(next)
    handleClickOption(next ?? 'all')
  }

  // the ranking (the average and the ratings to filter by) and the search
  // of the comments, off by default (visibility business.reviews.ranking,
  // business.reviews.search)
  const showRanking = themeVisible(theme, 'business.reviews.ranking')
  const showReviewDate = themeVisible(theme, 'business.reviews.review_date')
  const showCustomerComments = themeVisible(theme, 'business.reviews.customer_comments')
  const showSearch = themeVisible(theme, 'business.reviews.search')
  const hideElement = false

  const reviewPoints = [1, 2, 3, 4, 5]

  // a review with no comment counts in the average and in the ratings, but has no card
  // (and none if the theme hides the comments: a card of stars alone says nothing)
  const reviews = reviewsList?.reviews || []
  const written = showCustomerComments ? reviews.filter(commentOf) : []
  // the page: the 3 best (most stars, then the newest); the dialog lists every one that says something
  const listed = isColumnMode
    ? written
    : [...written].sort((a, b) => (Number(b.total) - Number(a.total)) || String(b.created_at).localeCompare(String(a.created_at))).slice(0, FEATURED_REVIEWS)
  const nameOf = (review) => reviewAuthorFromName(review?.name) || reviewAuthor(review?.user)
  // asked once for every comment that can be shown (the cards and the dialog's list, which gets the result by prop), not only the cards
  const fetchedAuthors = useReviewAuthors({ businessId: props.businessId, enabled: !props.authors && written.some((review) => !nameOf(review)) })
  const authors = props.authors || fetchedAuthors
  const authorOf = (review) => nameOf(review) || authors[review?.id] || ''

  // is a comment cut by its lines? Then the link is the way to read it whole
  const rowRef = useRef(null)
  const [isClipped, setIsClipped] = useState(false)
  const listedKey = listed.map((review) => review.id).join()
  useEffect(() => {
    const row = rowRef.current
    if (!row) return undefined
    const measure = () => setIsClipped([...row.querySelectorAll('[data-review-comment]')].some((comment) => comment.scrollHeight > comment.clientHeight + 1))
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [listedKey])

  const ratingsCount = Number(reviewsCount) || props.reviews?.length || reviews.length
  // the dialog can show the comments when the theme does and some review has one
  const hasWritten = showCustomerComments && (props.reviews || reviews).some(commentOf)
  // a block with no comments to show is the rating and the count in one line (the dialog too)
  const showSummary = ratingsCount > 0 && (!isColumnMode || !hasWritten)
  // the dialog with nothing to list (no review, or a search or a rating that leaves nothing) shows the empty state
  const isEmpty = isColumnMode && !reviewsList.loading && (reviews.length === 0 || (hasWritten && listed.length === 0))
  const average = Number(stars) || 0

  const ReviewList = () => {
    return (
      <>
        {!reviewsList.loading
          ? listed.map((review) => (
            <Review key={review.id} id='review' isColumnMode={isColumnMode}>
              <ReviewStars>
                {/* components.rating sm, an image named by the rating */}
                <Rating value={Number(review?.total) || 0} size='sm' label={t('STARS_OUT_OF_FIVE', '_NUMBER_ of 5 stars').replace('_NUMBER_', Number(review?.total) || 0)} />
                {/* visibility business.reviews.review_date hides only the date */}
                {showReviewDate && <ReviewTime>{moment.utc(review?.created_at).local().format('DD/MM/YY')}</ReviewTime>}
              </ReviewStars>
              {showCustomerComments && <ReviewItemContent data-review-comment isColumnMode={isColumnMode}>{commentOf(review)}</ReviewItemContent>}
              {authorOf(review) && (
                <ReviewAuthor>
                  <Avatar className='review-avatar' size='sm' fallback={authorOf(review).charAt(0).toUpperCase()} />
                  <h3>{authorOf(review)}</h3>
                </ReviewAuthor>
              )}
            </Review>
          ))
          : (
            <>
              {[...Array(2)].map((item, i) => (
                <SkeletonContainer key={i}>
                  <div>
                    <Skeleton width={100} height={30} />
                    <Skeleton width={100} />
                  </div>
                  <div>
                    <Skeleton width={150} height={50} />
                  </div>
                </SkeletonContainer>
              ))}

            </>
            )}
      </>
    )
  }

  return (
    <BusinessReviewsContainer>
      {reviewsList.error
        ? <p>{t('ERROR_UNKNOWN', 'An error has occurred')}</p>
        : (
          <>
            <ReviewsHeaderWrapper isColumnMode={isColumnMode}>
              {
                !reviewsList.loading
                  ? (
                    <>
                      <ModalHeading>{t('REVIEWS', 'Reviews')}</ModalHeading>
                      {/* the average and how many rated: reviews with no comment count here */}
                      {showSummary && (
                        <div className='ratings'>
                          <Rating value={average} size='sm' label={t('STARS_OUT_OF_FIVE', '_NUMBER_ of 5 stars').replace('_NUMBER_', average)} />
                          <b>{average.toFixed(1)}</b>
                          <span>{ratingsCount > 250 ? `${t('250_PLUS', '250+')} ${t('RATINGS', 'Ratings')}` : `${ratingsCount} ${t('RATINGS', 'Ratings')}`}</span>
                        </div>
                      )}
                    </>
                    )
                  : (
                    <Skeleton width={100} height={30} />
                    )
              }
            </ReviewsHeaderWrapper>
            {showSearch && (
              <ReviewOf>
                {!reviewsList.loading
                  ? (
                    <SearchContainer>
                      <SearchField
                        scope={props.businessId ? `reviews:${props.businessId}` : 'reviews'}
                        dataDocControl='reviews-search'
                        search={query}
                        onSearch={handleSearch}
                        placeholder={t('SEARCH', 'Search')}
                        suggest={() => []}
                        count={(term) => (props.reviews || reviews).filter((review) => commentOf(review) && matchesTerm(commentOf(review), term)).length}
                      />
                    </SearchContainer>
                    )
                  : <Skeleton width={200} height={30} />}
              </ReviewOf>
            )}
            {showRanking && (
              <ReviewsProgressWrapper>
                <p>{t('CUSTOMER_REVIEWS', 'Customers reviews')}</p>
                <ReviewsProgressContent>
                  {/* components.progress, the average of 5 stars */}
                  <ProgressBar size='sm' value={(stars / 5) * 100} aria-label={t('CUSTOMER_REVIEWS', 'Customers reviews')} />
                  <ReviewsRatingTargets>
                    {reviewPoints.map((reviewPoint, index) => (
                      <ReviewsMarkPoint
                        key={reviewPoint}
                        chartIndex={index}
                        aria-label={t('STARS_OUT_OF_FIVE', '_NUMBER_ of 5 stars').replace('_NUMBER_', reviewPoint)}
                        aria-pressed={ratingSelected === reviewPoint}
                        onClick={() => handleClickRaiting(reviewPoint)}
                      >
                        <ReviewStars as='span' aria-hidden='true'>
                          {reviewPoint}
                          <Icon name='starFilled' className='start' />
                        </ReviewStars>
                      </ReviewsMarkPoint>
                    ))}
                  </ReviewsRatingTargets>
                </ReviewsProgressContent>
              </ReviewsProgressWrapper>
            )}
            {isEmpty && (
              <NotFoundSource variant='empty' headingLevel='h3' icon='star' content={t('NO_REVIEWS', 'No reviews')} />
            )}
            {!hideElement && (listed.length > 0 || reviewsList.loading) && (
              <Content id='content' isColumnMode={isColumnMode}>
                <div className='reviews-container'>
                  {isColumnMode
                    ? (
                      <div className='reviews-container-column'>
                        <ReviewList />
                      </div>
                      )
                    : (
                      <div id='reviews' className='reviews-row' ref={rowRef} role='region' tabIndex={0} aria-label={t('REVIEWS', 'Reviews')}>
                        <ReviewList />
                      </div>
                      )}
                </div>
              </Content>
            )}
            {!isColumnMode && !reviewsList.loading && written.length > 0 && (written.length > listed.length || isClipped) && (
              <RatingsLink onClick={() => setIsModalOpen(true)}>
                {t('VIEW_ALL_REVIEWS', 'View all _count_ reviews').replace('_count_', written.length)}
              </RatingsLink>
            )}
          </>
          )}
      {isModalOpen && (
        <DialogOverlay
          size='sm'
          open={isModalOpen}
          data-doc-section='business-reviews-dialog'
          onClose={() => setIsModalOpen(false)}
        >
          <BusinessReviews
            businessId={props.businessId}
            reviews={props.reviews}
            businessName={props.businessName}
            stars={stars}
            authors={authors}
            isColumnMode
          />
        </DialogOverlay>
      )}
    </BusinessReviewsContainer>
  )
}

export const BusinessReviews = (props) => {
  const BusinessReviewProps = {
    ...props,
    UIComponent: BusinessReviewsUI
  }
  return <BusinessReviewController {...BusinessReviewProps} />
}
