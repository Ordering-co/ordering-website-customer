import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { blockStill, headingText, themeIconSize, themeMedia, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { cardBoxCss } from '~ui/src/styles/Card'
import { hairline, wrapText } from './partsStyles'

// the width from which the account pages are 75% of the screen (styles/Page): the list and the map go side by side there
const SIDE_BY_SIDE = 769
const WIDE = `@media (width >= ${SIDE_BY_SIDE}px)`
const NARROW = `@media (width < ${SIDE_BY_SIDE}px)`

/* "Map and list" (`map_list`, implementation notes): the saved addresses as a list with a map beside it, a pin for each one.
   Adding and editing happen in the list's own column. Without a map (no Google Maps key, or the theme hides it) it is
   the same list, alone. */

// the list's column beside the map, as shares of the width (the map is the wider one), and never narrower than a media level 5xl:
// at 1024 px its 2fr was 285 px and each word of an address had a line of its own
const columns = (theme) => `minmax(${themeMedia(theme, '5xl')}, 2fr) minmax(0, 3fr)`

export const MapListRoot = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
  ${blockStill}

  /* while the addresses load : a placeholder is a box of the size of what it stands for (a line of the
     text's own height), not a word on a line, which leaves the room of a descender */
  .react-loading-skeleton {
    display: block;
    line-height: inherit;
  }

  /* alone, the list keeps a readable width */
  ${({ $map }) => !$map && 'max-width: 60ch;'}

  ${WIDE} {
    ${({ $map, theme }) => $map && `grid-template-columns: ${columns(theme)};`}
    align-items: stretch;
    ${({ theme }) => `height: 70dvh; min-height: ${themeMedia(theme, '5xl')};`}
  }
`

export const Panel = styled.section`
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  ${({ theme }) => cardBoxCss(theme, 'card')}
  /* a pill theme's radius is a stadium: on a tall panel that clips its own content (the title, the button, the rows), so
     the corner stops at a space */
  border-radius: ${({ theme }) => `min(${themeRadius(theme, 'lg', 'card')}, ${themeSpace(theme, 'xl')})`};
`

export const PanelHead = styled.div`
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'lg')};
  border-bottom: ${({ theme }) => hairline(theme)};

  h2 {
    margin: 0;
    min-width: 0;
    ${({ theme }) => headingText(theme, 'h4')}
    ${wrapText}
  }
`

export const Rows = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
`

export const RowBox = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  min-width: 0;
  border-bottom: ${({ theme }) => hairline(theme)};
  background: ${({ theme, $lit }) => $lit ? themeColor(theme, 'primary_subtle') : themeColor(theme, 'surface')};

  &:last-child {
    border-bottom: 0;
  }
`

/* The part of a row that selects it (its Button, `.select`): its tag's tile, the address and, for the selected one, its
   notes in full. The room around its content is its children's, so the whole row is the button's touch area. */
export const RowMain = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  text-align: start;
  color: ${({ theme }) => themeColor(theme, 'text')};

  .select {
    flex: 1;
    min-width: 0;
    /* (the row's placeholder is a span, not the Button) */
    display: flex;
    align-items: center;
    /* a button centers its text by default; the address reads from the start */
    text-align: start;
  }
  .tile {
    position: relative;
    flex: none;
    display: grid;
    place-items: center;
    width: ${({ theme }) => themeMedia(theme, '3xs')};
    height: ${({ theme }) => themeMedia(theme, '3xs')};
    margin-inline: ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => themeSpace(theme, 'md')};
    border-radius: ${({ theme }) => themeRadius(theme, 'md')};
    background: ${({ theme, $lit }) => $lit ? themeColor(theme, 'primary') : themeColor(theme, 'surface_alt')};
    color: ${({ theme, $lit }) => $lit ? themeColor(theme, 'on_primary') : themeColor(theme, 'text')};

    svg {
      width: ${({ theme }) => themeIconSize(theme, 'md')};
      height: ${({ theme }) => themeIconSize(theme, 'md')};
    }
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'xxs')};
    padding-block: ${({ theme }) => themeSpace(theme, 'md')};
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 ${({ theme }) => themeSpace(theme, 'md')};
  }
  .head b {
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight'], weight: 700 })}
    ${wrapText}
  }
  .line {
    display: block;
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ $open }) => $open ? 'overflow-wrap: anywhere;' : 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap;'}
  }
  .notes {
    margin-top: ${({ theme }) => themeSpace(theme, 'xs')};
  }
`

export const RowMore = styled.div`
  flex: none;
  padding: 0 ${({ theme }) => themeSpace(theme, 'sm')};
`

/* The menu of a row: Edit, Use for ordering, Delete */
export const MenuList = styled.div`
  display: flex;
  flex-direction: column;
  padding: ${({ theme }) => themeSpace(theme, 'xs')};
  min-width: ${({ theme }) => themeMedia(theme, '5xl')};
`

/* Delete confirmed in the row itself: the address stays named, and what deleting it means is said before the button */
export const ConfirmRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  flex: 1;
  min-width: 0;
  padding: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'lg')};
  background: ${({ theme }) => themeColor(theme, 'danger_subtle')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}

  p {
    margin: 0;
    ${wrapText}
  }
  .ask b {
    color: ${({ theme }) => themeColor(theme, 'danger_text')};
  }
  .named {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
  }
`

export const FormBody = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: ${({ theme }) => themeSpace(theme, 'lg')};

  h2 {
    margin: 0 0 ${({ theme }) => themeSpace(theme, 'lg')};
    ${({ theme }) => headingText(theme, 'h4')}
    ${wrapText}
  }
  .lede {
    margin: calc(-1 * ${({ theme }) => themeSpace(theme, 'sm')}) 0 ${({ theme }) => themeSpace(theme, 'lg')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }
`

export const MapBox = styled.div`
  position: relative;
  min-height: ${({ theme }) => themeMedia(theme, '4xl')};
  overflow: hidden;
  border-radius: ${({ theme }) => `min(${themeRadius(theme, 'lg')}, ${themeSpace(theme, 'xl')})`};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};

  .canvas {
    position: absolute;
    inset: 0;
  }

  /* on a phone the map is above the list and, with the form open, out of the way */
  ${NARROW} {
    order: -1;
    /* the 16 / 9 of the min-height would otherwise ask for more width than a 360 px phone has */
    width: 100%;
    aspect-ratio: 16 / 9;
    ${({ $hidden }) => $hidden && 'display: none;'}
  }
`
