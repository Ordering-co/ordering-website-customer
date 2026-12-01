import { ChartLabelButton } from '~ui/src/design-system/components/ButtonAppearances'
import React from 'react'
import { Button } from '~ui/src/design-system/components/Button'
import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { getThemeCss, MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { MOBILE_TOUCH_QUERY } from '~ui/src/styles/TouchSlot'
import { sectionTitleTextCss } from '~ui/src/styles/SectionHeader'
import { headingText, themePart, themeSize, themeSpace, themeText, themeValue, blockStill } from '~/utils/themeTokens'

// The size of the icon inside the reviews' search field
// (components.search_bar's icon_size, over input's)

export const BusinessReviewsContainer = styled.div`
  width: 100%;
  overflow-x: hidden;
  padding: 0px;
  box-sizing: border-box;
  .reviews-container-column {
    display: flex;
    flex-direction: column;
    width: 100%;
  }
`

export const ReviewOf = styled.div``

// A value of components.business_reviews (base.<key>).
const reviewsValue = (theme, key) => themeValue(theme, 'business_reviews', `base.${key}`)

// Room for the card's shadow where the phone's row clips it (zero without a shadow): the row
// pads it and takes the same back in its margin, so the cards line up with the title.
const cardShadowRoom = (theme, sign = '') => {
  const { top, right, bottom, left } = getThemeCss(theme, 'card').base.shadow.reach
  return `${sign}${top}px ${sign}${right}px ${sign}${bottom}px ${sign}${left}px`
}

// The best reviews: 3 cards in a fixed row; on a phone the same cards swipe (scroll-snap, the next
// one peeking) and no scrollbar shows at any width.
export const Content = styled.div`
  width: 100%;
  margin: ${props => themeSpace(props.theme, 'lg')} 0;

  .reviews-row {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: ${props => themeSpace(props.theme, 'xl')};
    align-items: stretch;
  }

  @media (width < ${MOBILE_WEB_MAX_WIDTH}px) {
    .reviews-row {
      display: flex;
      gap: ${props => themeSpace(props.theme, 'md')};
      overflow-x: auto;
      overflow-y: hidden;
      overscroll-behavior-x: contain;
      scroll-snap-type: x mandatory;
      scrollbar-width: none;
      padding: ${({ theme }) => cardShadowRoom(theme)};
      margin: ${({ theme }) => cardShadowRoom(theme, '-')};
      scroll-padding-inline: ${({ theme }) => getThemeCss(theme, 'card').base.shadow.reach[theme.rtl ? 'right' : 'left']}px;
      &::-webkit-scrollbar {
        display: none;
      }
      > div {
        /* the next card peeks by the theme's xl size */
        flex: 0 0 min(${props => getThemeCss(props.theme, 'business_reviews').base.card_width}, calc(100% - ${props => themeSize(props.theme, 'xl')}));
        scroll-snap-align: start;
      }
    }
  }

`

export const Review = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'sm')};
  box-sizing: border-box;
  min-width: 0;
  padding: ${props => themeSpace(props.theme, 'lg')};
  width: ${props => getThemeCss(props.theme, 'business_reviews').base.card_width};
  max-width: 100%;
  /* a card of the theme (components.card) */
  ${props => themePart(props.theme, 'card', { background: 'base.background', border: 'base.border', 'border-radius': 'base.radius', 'box-shadow': 'base.shadow' })}

  /* in the row the grid (3) or the swipe sets the width */
  .reviews-row > & {
    width: auto;
  }

  ${({ isColumnMode, theme }) => isColumnMode && css`
    width: auto;
    margin-bottom: ${themeSpace(theme, 'md')};
  `}
`

export const SkeletonContainer = styled.div`
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: center;
    flex: 1;

    > div {
      display: flex;
      width: 100%;
      justify-content: space-between;
      align-items: center;
    }
`

export const ReviewsHeaderWrapper = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: flex-start;

  /* "Reviews" (the title of the section), "Ranking" (of the modal) */
  h2 {
    margin: ${props => themeSpace(props.theme, 'xl')} 0 0;
    ${props => headingText(props.theme, 'h2')}
  }
  /* the average and how many rated: one line under the title */
  .ratings {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: ${props => themeSpace(props.theme, 'sm')};
    ${props => themeText(props.theme, 'h3', { props: ['size', 'weight', 'family'], weight: 400 })}
    margin: 0;
    color: ${props => themeColor(props.theme, 'text')};
    b {
      font-weight: 700;
    }
  }

  ${({ isColumnMode, theme }) => isColumnMode && css`
    h2 {
      margin: 0 0 0 ${themeSpace(theme, 'xxl')};
    }
  `}

  ${({ isModal, theme }) => isModal && css`
    h2 {
      margin: 0 0 ${themeSpace(theme, 'xxxl')};
      ${props => headingText(props.theme, 'h2')}
    }
  `}
  /* a section of the business page: a section title (components.section_header:
     its text and color), no space of its own above it (the page parts its
     sections by the same space) */
  ${({ isModal, isColumnMode, theme }) => !isModal && !isColumnMode && css`
    h2 {
      margin-top: 0;
      ${sectionTitleTextCss(theme, { level: 'h2' })}
    }
  `}
`

export const ReviewsProgressWrapper = styled.div`
  overflow-x: auto;

  p {
    margin-top: 0;
    ${props => themeText(props.theme, 'body', { props: ['size'] })}
    color: ${props => themeColor(props.theme, 'text')};
  }
`

export const ReviewsProgressContent = styled.div`
  /* touch-target */ --reviews-rating-target: 44px;
  min-inline-size: calc(5 * var(--reviews-rating-target));
  min-block-size: calc(${({ theme }) => getThemeCss(theme, 'progress').sizes.sm.height} + ${({ theme }) => themeSpace(theme, 'xxl')});
  display: grid;
  grid-template-rows: minmax(${({ theme }) => themeSpace(theme, 'lg')}, auto) 1fr;
  align-items: start;
`

// Reserve one lane at the last mark and divide the remaining width evenly.
export const ReviewsRatingTargets = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(var(--reviews-rating-target), 1fr)) minmax(var(--reviews-rating-target), max-content);

  @media ${MOBILE_TOUCH_QUERY} {
    min-block-size: var(--reviews-rating-target);
  }
`

// A rating of the ranking: a button that filters the reviews by it (pressed
// while it does)
export const ReviewsMarkPoint = (props) => <ChartLabelButton {...props} />

export const ReviewTime = styled.p`
  ${props => themeText(props.theme, 'caption', { props: ['size'] })}
  color: ${props => themeColor(props.theme, 'text_muted')};
  margin: 0;
`

// who wrote it: the last line of a card
export const ReviewAuthor = styled.div`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
  margin-top: auto;

  /* the author of the review: the title of its block */
  h3 {
    ${props => themeText(props.theme, 'label')}
    color: ${props => themeColor(props.theme, 'text')};
    margin: 0;
    overflow-wrap: anywhere;
  }
`

export const ReviewItemContent = styled.div`
  ${props => themeText(props.theme, 'body_lg', { props: ['size'] })}
  color: ${props => themeColor(props.theme, 'text')};
  display: -webkit-box;
  -webkit-box-orient: vertical;
  white-space: pre-wrap;
  overflow-wrap: anywhere;

  /* the page cuts a comment to the theme's lines; the dialog reads it whole */
  ${({ isColumnMode, theme }) => !isColumnMode && css`
    -webkit-line-clamp: ${Math.round(reviewsValue(theme, 'comment_lines'))};
    overflow: hidden;
  `}
`

export const SearchContainer = styled.div`
  margin: ${props => themeSpace(props.theme, 'xxl')} 0;
`

export const ReviewStars = styled.div`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'xxs')};

  .star {
    ${props => blockStill(props.theme)}
  }

  > p {
    margin-inline-start: ${props => themeSpace(props.theme, 'xs')};
  }
`

// The link under the reviews that opens all of them: a button of components.link (lg).
export const RatingsLink = (props) => (
  <Button {...props} appearance='link' size='lg' />
)
