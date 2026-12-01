import styled, { css } from 'styled-components'
import { themeColor, legibleOver } from '~/utils/themeColors'
import { getThemeCss } from '~/utils/themeCss'
import { headingText, themeBorderStyle, themeBorderWidth, themeIconSize, themeOpacity, themePart, themePartText, themeRadius, themeSize, themeSpace, themeText } from '~/utils/themeTokens'
import { srOnlyCss } from '~ui/src/styles/Rules'
import { cardInnerControlCss, cardPadding, stretchedLinkCss } from '~ui/src/styles/Card'
import { StoreCardArrow, fineLine as line, storeCardBorder as cardBorder, storeCardCss as storeCard, storeCardLookCss as cardLook } from '~ui/src/styles/Card/storeCard'
import { badgeCss } from '~ui/src/styles/Badge'
import { logoPlateBackdropCss } from '~ui/src/styles/Logo'
import { ribbonCss } from '~ui/src/styles/Ribbon'
import { DESKTOP_MIN_WIDTH } from '~ui/src/components/RenderProductsLayout/storePageTemplate'

// The width from which the list has columns (rating, time, fee) and the filters beside it (the cut of the store page's desktop columns)
export const COLUMNS_MIN_WIDTH = DESKTOP_MIN_WIDTH

// The frame of a logo draws a shape, so it follows Identity (the logo of the grid and of the showcase is this one)
const frame = (theme) => `${themeBorderWidth(theme, 'thin')} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`
// Under the page's header, which publishes its measured height (its theme's is the fallback until it mounts)
const headerOffset = (theme) => `var(--header-height, ${getThemeCss(theme, 'header').base.height})`

export const ListWrapper = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
`

export const HiddenTitle = styled.h2`
  ${srOnlyCss}
`

export const SrOnly = styled.span`
  ${srOnlyCss}
`

/* ---------- the phone ---------- */

// The controls over the rows: order, shortcuts and the count; stuck under the header while the list scrolls
export const Toolbar = styled.div`
  position: sticky;
  top: ${({ theme }) => headerOffset(theme)};
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding-block: ${({ theme }) => themeSpace(theme, 'sm')};
  background: ${({ theme }) => themeColor(theme, 'background')};
  border-bottom: ${({ theme }) => line(theme)};
`

// The line between the chips of the design and the page's own filters in the same row
export const ChipDivider = styled.span`
  flex: none;
  align-self: center;
  width: ${({ theme }) => themeBorderWidth(theme, 'thin')};
  height: ${({ theme }) => themeSize(theme, 'xs')};
  margin-inline: ${({ theme }) => themeSpace(theme, 'xxs')};
  background: ${({ theme }) => themeColor(theme, 'border')};
`

export const CountLine = styled.p`
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
  b {
    color: ${({ theme }) => themeColor(theme, 'text')};
    font-weight: inherit;
  }
`

// The cards of the list, one under the other: a gap, no line between them
export const Rows = styled.ul`
  list-style: none;
  margin: 0;
  padding: ${({ theme }) => themeSpace(theme, 'md')} 0 0;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const RowItem = styled.li`
  min-width: 0;
`

export const Arrow = StoreCardArrow

// A store of the phone's list: logo, name with its details, the figures in one column of the same width, the arrow. A
// closed store has no figures: its Schedule goes under the name (a column of its own would leave the name a few letters)
export const Row = styled.article`
  ${({ theme }) => storeCard(theme)}
  display: grid;
  grid-template-columns: ${({ theme, $logo }) => ($logo ? `${themeSize(theme, 'lg')} ` : '')}minmax(0, 1fr) ${({ $closed }) => ($closed ? '' : 'fit-content(12ch) ')}${({ theme }) => themeIconSize(theme, 'md')};
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  ${({ $closed }) => $closed && css`
    > :nth-last-child(2) {
      grid-column: -3 / -2;
      grid-row: 2;
      justify-content: flex-start;
    }
    > :last-child {
      grid-column: -2 / -1;
      grid-row: 1;
    }
  `}
  ${({ $disabled, theme }) => $disabled && `opacity: ${themeOpacity(theme, 'disabled')};`}
`

export const Logo = styled.span`
  display: block;
  box-sizing: border-box;
  width: ${({ theme, $size }) => themeSize(theme, $size)};
  height: ${({ theme, $size }) => themeSize(theme, $size)};
  border: ${({ theme }) => frame(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'md', 'business_card')};
  background: ${({ theme }) => themeColor(theme, 'surface')} center / cover no-repeat;
  ${({ $image }) => $image && css`background-image: url("${$image}");`}
  flex-shrink: 0;
  ${({ theme }) => logoPlateBackdropCss(theme)}
`

export const Initials = styled(Logo)`
  display: grid;
  place-items: center;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'label')}
`

export const Mid = styled.div`
  min-width: 0;
`

// The name and the heart beside it: the name takes the room, the heart keeps its own
export const NameLine = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  min-width: 0;
  > h2, > h3, > h4 {
    flex: 1 1 auto;
    min-width: 0;
  }
`

export const Name = styled.h3`
  margin: 0;
  ${({ theme }) => themePart(theme, 'business_card', { color: 'base.name_color' })}
  ${({ theme }) => themePartText(theme, 'business_card', 'base.name')}
  ${({ $compact, theme }) => $compact && headingText(theme, 'h4')}
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
`

// The stretched link of the name: its ::after covers the row (the closest box with a position)
export const NameLink = styled.a.attrs(({ as }) => ({
  'data-card-link': '',
  ...(as === 'button' && { type: 'button' })
}))`
  ${({ theme }) => stretchedLinkCss(theme, 'business_card')}
`

export const Details = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'xxs')} 0 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: ${({ theme }) => themeSpace(theme, 'sm')};
  min-width: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
`

export const Types = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`

export const Rating = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
  svg {
    color: ${({ theme }) => themeColor(theme, 'rating')};
    font-size: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
  .score {
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
`

export const Tags = styled.span`
  display: inline-flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
`

export const FeaturedTag = styled.span`
  ${({ theme }) => badgeCss(theme, { variant: 'neutral', size: 'sm' })}
`

// A ribbon of the data's color and shape, in line with the details
export const RibbonTag = styled.span`
  ${({ theme, $rounded, $capsule }) => ribbonCss(theme, { rounded: $rounded, capsule: $capsule })}
  background: ${({ $color, theme }) => $color || themeColor(theme, 'primary')};
  color: ${({ $color, theme }) => legibleOver(themeColor(theme, 'on_primary'), $color || themeColor(theme, 'primary'))};
  white-space: nowrap;
`

// The figures: time over fee, always the same column, ending at the end edge
export const Figures = styled.div`
  display: grid;
  justify-items: end;
  align-content: center;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  min-width: 0;
  text-align: end;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
`

export const Time = styled.span`
  ${({ theme }) => themeText(theme, 'label')}
`

export const Fee = styled.span`
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
`

export const Free = styled.span`
  color: ${({ theme }) => themeColor(theme, 'success_text')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line', 'family'] })}
  font-weight: inherit;
`

export const Quiet = styled.span`
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
`

export const Status = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  max-width: 100%;
  padding: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'sm')};
  border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
  background: ${({ theme }) => themeColor(theme, 'warning_subtle')};
  color: ${({ theme }) => themeColor(theme, 'warning_text')};
  ${({ theme }) => themeText(theme, 'caption')}
`

export const StatusLine = styled.div`
  margin-top: ${({ theme }) => themeSpace(theme, 'xs')};
`

// "12 minutes to close" of an open store: the warning's text, with its clock
export const Soon = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  color: ${({ theme }) => themeColor(theme, 'warning_text')};
  ${({ theme }) => themeText(theme, 'caption')}
  svg {
    flex-shrink: 0;
    font-size: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
`

// The Schedule button: over the row's link, so its click is its own
export const Action = styled.div`
  ${({ theme }) => cardInnerControlCss(theme)}
  display: flex;
  justify-content: flex-end;
  min-width: 0;
`

export const Match = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'xxs')} 0 0;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'caption')}
  overflow-wrap: anywhere;
  mark {
    background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
    color: inherit;
    border-radius: ${({ theme }) => themeRadius(theme, 'xs')};
  }
`

// The strip that folds the closed stores
export const Strip = styled.div`
  padding-block: ${({ theme }) => themeSpace(theme, 'lg')};
`

export const Notice = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'md')} 0 0;
  padding: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'lg')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body')}
`

export const Tally = styled.p`
  margin: 0;
  padding-block: ${({ theme }) => themeSpace(theme, 'xl')};
  text-align: center;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
`

export const NoMatch = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding-block: ${({ theme }) => themeSpace(theme, 'xxl')};
  text-align: center;
  h3 {
    margin: 0;
  }
  p {
    margin: 0;
    max-width: min(100%, 50ch);
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
  }
`

/* ---------- the desktop: filters beside the cards ---------- */

export const Layout = styled.div`
  display: grid;
  grid-template-columns: ${({ $solo }) => ($solo ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 4fr)')};
  align-items: start;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
`

export const Aside = styled.aside`
  position: sticky;
  top: ${({ theme }) => headerOffset(theme)};
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  max-height: calc(100dvh - ${({ theme }) => headerOffset(theme)});
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-block: ${({ theme }) => themeSpace(theme, 'sm')};
  /* room for the focus ring of the rows at the edges of the box that scrolls */
  padding-inline: ${({ theme }) => themeSpace(theme, 'xs')};
`

export const AsideGroup = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  h3 {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'label')}
  }
`

export const GroupItems = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
`

export const Main = styled.div`
  min-width: 0;
`

export const CountBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  padding-block: ${({ theme }) => themeSpace(theme, 'sm')};
`

// The columns of the desktop's cards and of their header, the same for both so the figures line up: the store, then
// each figure the theme shows, then the status and Schedule of a closed store, then the arrow
const columnsOf = (theme, { rating, time, fee }) => [
  'minmax(0, 1fr)',
  rating && '14ch',
  time && '18ch',
  fee && '16ch',
  'minmax(0, 24ch)',
  themeIconSize(theme, 'md')
].filter(Boolean).join(' ')

// The names of the columns, over the cards: the order of the list is the column the visitor sorts by. It sticks under the
// header while the cards scroll under it.
export const ColumnHead = styled.div`
  position: sticky;
  top: ${({ theme }) => headerOffset(theme)};
  z-index: 1;
  display: grid;
  grid-template-columns: ${({ theme, $columns }) => columnsOf(theme, $columns)};
  column-gap: ${({ theme }) => themeSpace(theme, 'sm')};
  align-items: center;
  /* the card's own box, so every name sits over its figures */
  box-sizing: border-box;
  padding-inline: ${({ theme }) => cardPadding(theme, 'business_card')};
  border: ${({ theme }) => cardBorder(theme)};
  border-color: transparent;
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'label')}
  > * {
    min-width: 0;
  }
  .plain {
    ${({ theme }) => themeText(theme, 'button')}
  }
`

// A store of the desktop: its card with the store, its figures in columns, and the arrow
export const DeskRow = styled.article`
  ${({ theme }) => storeCard(theme)}
  display: grid;
  grid-template-columns: ${({ theme, $columns }) => columnsOf(theme, $columns)};
  column-gap: ${({ theme }) => themeSpace(theme, 'sm')};
  align-items: center;
  ${({ theme }) => themeText(theme, 'body')}
  ${({ $disabled, theme }) => $disabled && `opacity: ${themeOpacity(theme, 'disabled')};`}
  > * {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  /* the figures start where the name of their column does (the sort button's own space, a space of the theme) */
  > :not(:first-child, :last-child) {
    padding-inline-start: ${({ theme }) => themeSpace(theme, 'md')};
  }
`

// The status and Schedule of a closed store, at the end of its card
export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const Cell = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
`

// A placeholder card while the stores load (the phone's and the desktop's)
export const SkeletonRow = styled.div`
  ${({ theme }) => cardLook(theme)}
  display: grid;
  grid-template-columns: ${({ theme }) => themeSize(theme, 'lg')} minmax(0, 1fr) 12ch;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`

// The desktop skeleton's column head: the loaded one's box (a placeholder in each name), in the flow instead of sticky
export const SkeletonHead = styled(ColumnHead)`
  position: static;
  .react-loading-skeleton {
    line-height: inherit;
  }
`
