import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { cardHoverCss, themeBorderStyle, themeBorderWidth, themeMedia, themeOpacity, themeRadius, themeSize, themeSpace, themeText } from '~/utils/themeTokens'
import { cardBoxCss, cardDecorationCss, cardInnerControlCss, cardPadding, stretchedCardCss } from '~ui/src/styles/Card'
import { logoPlateBackdropCss } from '~ui/src/styles/Logo'
import { DESKTOP_MIN_WIDTH } from '~ui/src/components/RenderProductsLayout/storePageTemplate'
import { Initials } from '../ListLayout/styles'

const line = (theme) => `${themeBorderWidth(theme, 'thin')} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`
const DESKTOP = `@media (min-width: ${DESKTOP_MIN_WIDTH}px)`

/* ---------- the block of featured stores: cards with their dishes ---------- */

// One column on a phone; two from the desktop, and a card that is alone (or the odd one out) takes both
export const Cards = styled.ul`
  list-style: none;
  margin: 0;
  padding: ${({ theme }) => themeSpace(theme, 'md')} 0 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  ${DESKTOP} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

export const CardItem = styled.li`
  display: flex;
  min-width: 0;
  ${({ $wide }) => $wide && css`
    ${DESKTOP} {
      grid-column: 1 / -1;
    }
  `}
`

export const Card = styled.article`
  ${({ theme }) => stretchedCardCss(theme, 'business_card')}
  /* the card's controls sit over its link with a z-index of their own: kept inside the card, so the list's sticky controls stay over them */
  isolation: isolate;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  ${({ theme }) => cardBoxCss(theme, 'business_card')}
  ${({ theme }) => cardHoverCss(theme, 'business_card')}
  ${({ $disabled, theme }) => $disabled && `opacity: ${themeOpacity(theme, 'disabled')};`}
  /* alone on the desktop: the cover at the start (two fifths) and the store and its dishes beside it */
  ${({ $wide, $cover }) => $wide && $cover && css`
    ${DESKTOP} {
      display: grid;
      grid-template-columns: 2fr 3fr;
    }
  `}
`

const coverRadius = ({ theme }) => css`
  border-start-start-radius: ${themeRadius(theme, 'md', 'business_card')};
  border-start-end-radius: ${themeRadius(theme, 'md', 'business_card')};
`

// A low cover: on a desktop two cards share the row, each over 600px wide, and a cover of the phone's proportion would be
// 300px tall, as much as the store and its dishes under it
export const CoverBox = styled.div`
  position: relative;
  overflow: hidden;
  aspect-ratio: ${({ $short }) => ($short ? '16 / 6' : '16 / 7')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  ${coverRadius}
  ${DESKTOP} {
    aspect-ratio: ${({ $short }) => ($short ? '16 / 4' : '16 / 5')};
  }
  ${({ $wide }) => $wide && css`
    ${DESKTOP} {
      aspect-ratio: auto;
      min-height: 100%;
      border-start-end-radius: 0;
      border-end-start-radius: ${({ theme }) => themeRadius(theme, 'md', 'business_card')};
    }
  `}
`

export const CoverImage = styled.div`
  position: absolute;
  inset: 0;
  background: center / cover no-repeat;
  ${({ $image }) => $image && css`background-image: url("${$image}");`}
`

// The marks over the cover, at the start
export const Marks = styled.div`
  position: absolute;
  top: ${({ theme }) => themeSpace(theme, 'sm')};
  inset-inline: ${({ theme }) => themeSpace(theme, 'sm')};
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  ${({ theme }) => cardDecorationCss(theme)}
`

// The marks of a card without a cover, under its name
export const LineMarks = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
`

export const CardBody = styled.div`
  min-width: 0;
  padding: ${({ theme }) => cardPadding(theme, 'business_card') || themeSpace(theme, 'md')};
  ${({ $wide }) => $wide && css`
    ${DESKTOP} {
      align-self: center;
      padding: ${({ theme }) => themeSpace(theme, 'xl')};
    }
  `}
`

export const Head = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
`

// The logo of the card, riding over the cover's lower edge when there is a cover
export const LogoBox = styled.span`
  position: relative;
  flex: none;
  display: block;
  line-height: 0;
  ${({ $over, theme }) => $over && css`
    margin-top: calc(-0.5 * ${themeSize(theme, 'lg')});
    ${({ $wide }) => $wide && css`
      ${DESKTOP} {
        margin-top: 0;
      }
    `}
  `}
  ${({ theme }) => cardDecorationCss(theme)}
`

export const Text = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  > * {
    max-width: 100%;
  }
`

// The heart, at the end of the head
export const HeartPlace = styled.div`
  flex: none;
  margin-inline-end: calc(-1 * ${({ theme }) => themeSpace(theme, 'sm')});
`

/* ---------- the dishes ---------- */

export const Dishes = styled.ul`
  list-style: none;
  margin: ${({ theme }) => themeSpace(theme, 'md')} 0 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  ${DESKTOP} {
    gap: ${({ theme }) => themeSpace(theme, 'md')};
  }
`

export const DishItem = styled.li`
  display: flex;
  min-width: 0;
`

// A dish is a link of its own, over the card's link: it opens the store at that product
export const DishLink = styled.a`
  ${({ theme }) => cardInnerControlCss(theme)}
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  width: 100%;
  min-width: 0;
  color: inherit;
  text-decoration: none;
  border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
  cursor: pointer;
`

export const Pic = styled.span`
  display: block;
  aspect-ratio: 3 / 2;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
  ${({ $hit, theme }) => $hit && css`box-shadow: 0 0 0 ${themeBorderWidth(theme, 'thick')} ${themeColor(theme, 'primary')};`}
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`

export const DishName = styled.span`
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'caption')}
  mark {
    background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
    color: inherit;
    border-radius: ${({ theme }) => themeRadius(theme, 'xs')};
  }
`

export const DishPrice = styled.span`
  color: ${({ theme }) => themeColor(theme, 'text')};
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  ${({ theme }) => themeText(theme, 'label')}
`

export const DishWas = styled.s`
  margin-inline-start: ${({ theme }) => themeSpace(theme, 'xs')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  font-weight: inherit;
`

export const DishSkeleton = styled.span`
  display: block;
  width: 100%;
  aspect-ratio: 3 / 2;
  border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
  background: ${({ theme }) => themeColor(theme, 'border')};
`

/* ---------- the rest of the stores: a row with a thumbnail ---------- */

export const Lines = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  ${DESKTOP} {
    display: grid;
    grid-template-columns: repeat(${({ $columns }) => $columns}, minmax(0, 1fr));
    column-gap: ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

export const LineItem = styled.li`
  min-width: 0;
  border-bottom: ${({ theme }) => line(theme)};
`

export const Line = styled.article`
  position: relative;
  /* the row's controls sit over its link with a z-index of their own: kept inside the row, so the list's sticky controls stay over them */
  isolation: isolate;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  padding-block: ${({ theme }) => themeSpace(theme, 'md')};
  ${({ $disabled, theme }) => $disabled && `opacity: ${themeOpacity(theme, 'disabled')};`}
`

// The thumbnail: the store's cover, or its logo, in a media box of the theme
const thumb = ({ theme }) => css`
  flex: none;
  box-sizing: border-box;
  display: block;
  width: ${themeMedia(theme, '3xs')};
  height: ${themeMedia(theme, '3xs')};
  border-radius: ${themeRadius(theme, 'md', 'business_card')};
`
export const Thumb = styled.span`
  ${thumb}
  background: ${({ theme }) => themeColor(theme, 'surface_alt')} center / cover no-repeat;
  ${({ $image }) => $image && css`background-image: url("${$image}");`}
  ${({ theme }) => logoPlateBackdropCss(theme)}
`
export const ThumbInitials = styled(Initials)`
  ${thumb}
  display: grid;
`

export const LineText = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  > * {
    max-width: 100%;
  }
`

export const LineKind = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  min-width: 0;
`

export const Note = styled.p`
  margin: 0;
  padding-top: ${({ theme }) => themeSpace(theme, 'md')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
`
