import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { getThemeCss } from '~/utils/themeCss'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeBreakpoint.mjs'
import { cardHoverCss, themeMedia, themeOpacity, themeRadius, themeShadow, themeSize, themeSpace, themeText } from '~/utils/themeTokens'
import { cardBoxCss, cardDecorationCss, cardPadding, stretchedCardCss } from '~ui/src/styles/Card'
import { businessCardHeaderHeights } from '~ui/src/components/BusinessController/styles'
import { Initials, Logo } from '../ListLayout/styles'

// The columns of the grid: one on a phone, then as many as the legacy card's rows (`business_listing_page.base.rows`)
// from the widths where its cards changed their share of the row
export const Grid = styled.ul`
  list-style: none;
  margin: 0;
  padding: ${({ theme }) => themeSpace(theme, 'md')} 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  @media (min-width: 681px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @media (min-width: 993px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  @media (min-width: 1400px) {
    grid-template-columns: repeat(${({ $rows }) => ($rows === 3 ? 3 : 4)}, minmax(0, 1fr));
  }
`

export const GridItem = styled.li`
  display: flex;
  min-width: 0;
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
`

// The cover: the card's header height (lower than the listing's), or, without a cover, the logo large on a plain box
export const Media = styled.div`
  position: relative;
  flex: none;
  height: ${({ theme }) => businessCardHeaderHeights(theme).size};
  ${({ theme }) => businessCardHeaderHeights(theme).mobile && css`
    @media (max-width: ${MOBILE_WEB_MAX_WIDTH - 1}px) {
      height: ${businessCardHeaderHeights(theme).mobile};
    }
  `}
`

const topRadius = ({ theme }) => css`
  border-start-start-radius: ${themeRadius(theme, 'md', 'business_card')};
  border-start-end-radius: ${themeRadius(theme, 'md', 'business_card')};
`

export const Cover = styled.div`
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: ${({ theme }) => getThemeCss(theme, 'business_card').base.header_background} center / cover no-repeat;
  ${({ $image }) => $image && css`background-image: url("${$image}");`}
  ${topRadius}
`

export const Plain = styled.div`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  ${topRadius}
`

// The logo of a store without a cover: large, in the cover's place (a media box of the theme)
const large = ({ theme }) => css`
  && {
    width: ${themeMedia(theme, '2xs')};
    height: ${themeMedia(theme, '2xs')};
  }
`
export const BigLogo = styled(Logo)`
  ${large}
`
export const BigInitials = styled(Initials)`
  ${large}
  ${({ theme }) => themeText(theme, 'h3')}
`

// The logo that rides over the cover's lower edge
export const Mounted = styled.span`
  position: absolute;
  inset-inline-start: ${({ theme }) => themeSpace(theme, 'md')};
  bottom: 0;
  transform: translateY(50%);
  display: block;
  line-height: 0;
  ${({ theme }) => cardDecorationCss(theme)}
  > * {
    box-shadow: ${({ theme }) => themeShadow(theme, 'sm')};
  }
`

// The marks over the cover, at the start; the favorite takes the end
export const Marks = styled.div`
  position: absolute;
  top: ${({ theme }) => themeSpace(theme, 'sm')};
  inset-inline: ${({ theme }) => themeSpace(theme, 'sm')} calc(${({ theme }) => themeSize(theme, 'lg')} + ${({ theme }) => themeSpace(theme, 'sm')});
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  min-width: 0;
  ${({ theme }) => cardDecorationCss(theme)}
`

export const FavoritePlace = styled.div`
  position: absolute;
  top: ${({ theme }) => themeSpace(theme, 'xs')};
  inset-inline-end: ${({ theme }) => themeSpace(theme, 'xs')};
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: ${({ theme }) => themeSize(theme, 'md')};
  min-height: ${({ theme }) => themeSize(theme, 'md')};
  border-radius: ${({ theme }) => themeRadius(theme, 'full')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  box-shadow: ${({ theme }) => themeShadow(theme, 'sm')};
`

export const Body = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  padding: ${({ theme }) => cardPadding(theme, 'business_card') || themeSpace(theme, 'md')};
  /* under a logo that rides over the cover, room for its lower half */
  ${({ $mounted, theme }) => $mounted && `padding-top: calc(${themeSize(theme, 'xl')} / 2 + ${themeSpace(theme, 'sm')});`}
  > * {
    max-width: 100%;
  }
`
