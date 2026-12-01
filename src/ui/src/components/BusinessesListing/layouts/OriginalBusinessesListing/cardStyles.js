import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { headingText, themeIconSize, themePart, themePartText, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { cardInnerControlCss } from '~ui/src/styles/Card'
import { badgeCss } from '~ui/src/styles/Badge'

// The small pieces the cards of the grid and of the showcase share: the figures line, the closed line, the types, the
// slot of the favorite. The logo, the name, the status and the tags are `ListLayout/styles`'.

// Rating, time and fee in one line; each one that the store has, none painted for what it has not
export const Meta = styled.p`
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  /* the card's own meta text and color (components.business_card.base.meta, meta_color) */
  ${({ theme }) => themePart(theme, 'business_card', { color: 'base.meta_color' })}
  ${({ theme }) => themePartText(theme, 'business_card', 'base.meta')}
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
`

export const MetaItem = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  svg {
    flex-shrink: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    font-size: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
`

// "12 minutes to close" of an open store: the warning's text, as the closed status is
export const ClosingSoon = styled(MetaItem)`
  color: ${({ theme }) => themeColor(theme, 'warning_text')};
  svg {
    color: inherit;
  }
`

// "Closed · Opens 11:30" and Schedule: the way out of a closed store, in the card
export const ClosedLine = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'sm')};
  min-width: 0;
`

// The Schedule button: over the card's link, so its click is its own
export const ScheduleSlot = styled.span`
  ${({ theme }) => cardInnerControlCss(theme)}
  display: inline-flex;
  max-width: 100%;
`

export const Types = styled.p`
  margin: 0;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
`

// The discount of a store ("Discount 10%"): a badge of the theme, as the legacy card paints it
export const OfferTag = styled.span`
  ${({ theme }) => badgeCss(theme, { variant: 'primary', size: 'sm' })}
`

// The favorite heart: over the card's link
export const FavoriteSlot = styled.span`
  ${({ theme }) => cardInnerControlCss(theme)}
  display: inline-flex;
  flex-shrink: 0;
`

// The head of a group of stores ("Opens later", "Featured"): its title and, under it, what the group is
export const GroupHead = styled.div`
  padding-top: ${({ theme }) => themeSpace(theme, 'lg')};
  p {
    margin: ${({ theme }) => themeSpace(theme, 'xxs')} 0 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body')}
  }
`

export const GroupTitle = styled.h2`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => headingText(theme, 'h4')}
`

// A placeholder line while a store loads: the soft line color of the theme (as react-loading-skeleton paints in this
// app), of the width it will have. A line of the page is a box, not a text, so it holds its width in a column.
export const Bone = styled.span`
  display: block;
  width: ${({ $width }) => $width || '100%'};
  height: ${({ theme, $tall }) => themeSpace(theme, $tall ? 'lg' : 'md')};
  border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
  background: ${({ theme }) => themeColor(theme, 'border')};
`

/* The scope of a loading skeleton made of the page's own pieces: a placeholder takes the line height of the text it stands for
   , so the box is the loaded one's */
export const SkeletonScope = styled.div`
  .react-loading-skeleton {
    line-height: inherit;
  }
`
