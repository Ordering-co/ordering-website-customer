import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { headingText, pageGutter, radiusBelowPill, themeIconSize, themeRadius, themeSize, themeSpace, themeText } from '~/utils/themeTokens'
import { srOnlyCss } from '~ui/src/styles/Rules'
import { fineLine, storeCardLookCss } from '~ui/src/styles/Card/storeCard'

/* The franchise's store selector : the screen that takes the home's place on a franchise's site. Four designs
   share these parts (components.store_selector.base.layout). Every value is the theme's; the pieces (Button, Chip, Input,
   Tabs, Dialog) paint themselves. */

const MEDIUM_MIN = 768
// from this width the list and the map of `list_map` sit side by side (under it they are two tabs)
export const WIDE_MIN = 1024

// A box that holds buttons or cards is too tall for a pill (theme radius "full": an oval its own content sticks out of):
// its corners never round past `xl`; any other radius is the theme's
const boxRadius = (theme, component) => radiusBelowPill(theme, themeRadius(theme, 'md', component), themeSpace(theme, 'xl'))

const gutter = (props) => `${pageGutter(props.theme)}px`

export const Root = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  color: ${props => themeColor(props.theme, 'text')};
`

export const Page = styled.div`
  box-sizing: border-box;
  display: grid;
  align-content: start;
  gap: ${props => themeSpace(props.theme, 'lg')};
  width: 100%;
  min-width: 0;
  max-inline-size: 150ch;
  margin-inline: auto;
  padding: ${props => themeSpace(props.theme, 'xl')} ${gutter} ${props => themeSpace(props.theme, 'xxl')};
`

export const Head = styled.header`
  display: grid;
  gap: ${props => themeSpace(props.theme, 'xs')};
  min-width: 0;

  h1 {
    margin: 0;
    overflow-wrap: anywhere;
    text-wrap: balance;
    ${props => headingText(props.theme, 'h1')}
  }
  p {
    margin: 0;
    color: ${props => themeColor(props.theme, 'text_muted')};
    ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })}
    text-wrap: pretty;
  }
  /* while it loads: a box of the line it will hold */
  .react-loading-skeleton { display: block; line-height: inherit; }
`

/* The order type and the place (address, browser's location): what every design asks before it can say who is nearest */
export const Controls = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')} ${props => themeSpace(props.theme, 'lg')};
  min-width: 0;

  .place {
    display: flex;
    flex: 1 1 28ch;
    flex-wrap: wrap;
    align-items: center;
    gap: ${props => themeSpace(props.theme, 'sm')};
    min-width: 0;
  }
  .field { flex: 1 1 24ch; display: flex; min-width: 0; }
  .field-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })}
  }
  .field-label {
    color: ${props => themeColor(props.theme, 'text_muted')};
    ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
  }
  .field-value {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    ${props => themeText(props.theme, 'body', { props: ['weight'], weight: 600 })}
  }
  .field-value.placeholder {
    color: ${props => themeColor(props.theme, 'text_muted')};
    ${props => themeText(props.theme, 'body', { props: ['weight'] })}
  }
  .field-action {
    flex: none;
    margin-inline-start: ${props => themeSpace(props.theme, 'md')};
    color: ${props => themeColor(props.theme, 'primary_text')};
    ${props => themeText(props.theme, 'body', { props: ['weight'], weight: 600 })}
  }
  /* (the icons keep the size the theme gives the Icon: no size is forced here) */
  svg { flex: none; }
`

/* A message that says what happens and what to do: closed everywhere, nobody delivers, location denied, phone only */
export const NoticeBox = styled.section`
  box-sizing: border-box;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: ${props => themeSpace(props.theme, 'sm')} ${props => themeSpace(props.theme, 'md')};
  padding: ${props => themeSpace(props.theme, 'md')};
  border: ${props => fineLine(props.theme)};
  border-radius: ${props => boxRadius(props.theme)};
  background: ${props => themeColor(props.theme, 'surface_alt')};
  min-width: 0;

  .ill {
    display: grid;
    place-items: center;
    width: ${props => themeSize(props.theme, 'lg')};
    height: ${props => themeSize(props.theme, 'lg')};
    border-radius: ${props => themeRadius(props.theme, 'full')};
    background: ${props => themeColor(props.theme, 'background')};
    color: ${props => themeColor(props.theme, 'text_muted')};
    svg { width: ${props => themeIconSize(props.theme, 'md')}; height: ${props => themeIconSize(props.theme, 'md')}; }
  }
  .text { display: grid; gap: ${props => themeSpace(props.theme, 'xxs')}; min-width: 0; }
  h2 { margin: 0; ${props => headingText(props.theme, 'h4')} }
  p { margin: 0; color: ${props => themeColor(props.theme, 'text_muted')}; ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })} text-wrap: pretty; }
  .acts { grid-column: 2; display: flex; flex-wrap: wrap; gap: ${props => themeSpace(props.theme, 'sm')}; }
`

/* The search and the filters over a long list */
export const Filters = styled.div`
  display: grid;
  gap: ${props => themeSpace(props.theme, 'sm')};
  min-width: 0;

  .search { max-inline-size: 60ch; }
  .chips { display: flex; flex-wrap: nowrap; gap: ${props => themeSpace(props.theme, 'xs')}; overflow-x: auto; padding-block: ${props => themeSpace(props.theme, 'xxs')}; }
  .chips > * { flex: none; }
  .count { color: ${props => themeColor(props.theme, 'text_muted')}; font-variant-numeric: tabular-nums; ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })} }
`

export const Empty = styled.p`
  margin: 0;
  color: ${props => themeColor(props.theme, 'text_muted')};
  ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })}
`

export const Cards = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: ${props => themeSpace(props.theme, 'md')};
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;

  ${props => props.$grid && css`
    @media (min-width: ${MEDIUM_MIN}px) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    @media (min-width: ${WIDE_MIN}px) { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  `}
  > li { min-width: 0; display: flex; }
  > li > * { flex: 1; }
`

/* A location: its name, address, whether it is open and how far, and the two ways to order */
export const Card = styled.article`
  ${props => storeCardLookCss(props.theme)}
  border-radius: ${props => boxRadius(props.theme, 'business_card')};
  display: grid;
  align-content: start;
  gap: ${props => themeSpace(props.theme, 'sm')};
  min-width: 0;

  ${props => props.$highlight && css`
    border-color: ${themeColor(props.theme, 'primary')};
  `}
  ${props => props.$muted && css`
    .name { color: ${themeColor(props.theme, 'text_muted')}; }
  `}

  .top { display: flex; flex-wrap: wrap; align-items: baseline; gap: ${props => themeSpace(props.theme, 'xs')} ${props => themeSpace(props.theme, 'sm')}; min-width: 0; }
  .name { margin: 0; min-width: 0; overflow-wrap: anywhere; ${props => themeText(props.theme, 'body', { props: ['size', 'line', 'weight'], weight: 600 })} }
  .name a { color: inherit; text-decoration: none; }
  .name a:hover { text-decoration: underline; }
  .addr { margin: 0; color: ${props => themeColor(props.theme, 'text_muted')}; overflow-wrap: anywhere; ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })} }
  .badge {
    padding: ${props => themeSpace(props.theme, 'xxs')} ${props => themeSpace(props.theme, 'sm')};
    border-radius: ${props => themeRadius(props.theme, 'full')};
    background: ${props => themeColor(props.theme, 'surface_alt')};
    color: ${props => themeColor(props.theme, 'text')};
    white-space: nowrap;
    ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
  }
  .badge.you { background: ${props => themeColor(props.theme, 'primary')}; color: ${props => themeColor(props.theme, 'on_primary')}; }
  .meta { display: flex; flex-wrap: wrap; align-items: center; gap: ${props => themeSpace(props.theme, 'xxs')} ${props => themeSpace(props.theme, 'md')}; color: ${props => themeColor(props.theme, 'text_muted')}; font-variant-numeric: tabular-nums; ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })} }
  .status { display: inline-flex; align-items: center; gap: ${props => themeSpace(props.theme, 'xs')}; color: ${props => themeColor(props.theme, 'text')}; }
  .actions { display: flex; flex-wrap: wrap; gap: ${props => themeSpace(props.theme, 'sm')}; align-self: end; }
  .actions > * { flex: 1 1 auto; }
`

/* The nearest design's card and the steps' panel: one surface that holds the answer */
export const Panel = styled.section`
  box-sizing: border-box;
  display: grid;
  gap: ${props => themeSpace(props.theme, 'lg')};
  /* the page's width, as the controls row above it and the other designs' lists (not a narrow column at its start) */
  width: 100%;
  min-width: 0;
  padding: ${props => themeSpace(props.theme, 'lg')};
  border: ${props => fineLine(props.theme)};
  border-radius: ${props => boxRadius(props.theme)};
  background: ${props => themeColor(props.theme, 'surface')};

  h2 { margin: 0; overflow-wrap: anywhere; text-wrap: balance; ${props => headingText(props.theme, 'h2')} }
  .kicker { margin: 0; color: ${props => themeColor(props.theme, 'text_muted')}; ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })} }
  .lead { margin: 0; color: ${props => themeColor(props.theme, 'text_muted')}; ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })} text-wrap: pretty; }
  .acts { display: flex; flex-wrap: wrap; gap: ${props => themeSpace(props.theme, 'sm')}; }
  .acts > * { flex: 1 1 auto; }
  .back { justify-self: start; }
  .choices { display: grid; gap: ${props => themeSpace(props.theme, 'sm')}; }
  /* a wide panel: the buttons keep their own width, the choices sit side by side */
  @media (min-width: ${MEDIUM_MIN}px) {
    .acts > * { flex: 0 1 auto; }
    .choices { grid-template-columns: repeat(auto-fit, minmax(24ch, 1fr)); }
  }
  .choice-text { display: grid; gap: ${props => themeSpace(props.theme, 'xxs')}; text-align: start; }
  /* the button's own colour: a muted grey on the solid (selected) button is unreadable */
  .choice-text .sub { color: inherit; ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })} }
  .or { margin: 0; color: ${props => themeColor(props.theme, 'text_muted')}; text-align: center; ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })} }
`

/* list_map: the list beside the map from 1024 px, a List / Map switch under it */
export const Split = styled.div`
  display: grid;
  gap: ${props => themeSpace(props.theme, 'lg')};
  min-width: 0;

  @media (min-width: ${WIDE_MIN}px) {
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    align-items: start;
    column-gap: ${props => themeSpace(props.theme, 'xl')};
  }
`

export const MapBox = styled.div`
  overflow: hidden;
  border: ${props => fineLine(props.theme)};
  border-radius: ${props => boxRadius(props.theme)};
  background: ${props => themeColor(props.theme, 'surface_alt')};
  min-width: 0;

  img { display: block; width: 100%; height: auto; }

  @media (min-width: ${WIDE_MIN}px) {
    position: sticky;
    top: ${props => themeSpace(props.theme, 'lg')};
  }
`

export const MapNote = styled.p`
  margin: 0;
  padding: ${props => themeSpace(props.theme, 'lg')};
  color: ${props => themeColor(props.theme, 'text_muted')};
  ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })}
`

export const DialogBody = styled.div`
  display: grid;
  gap: ${props => themeSpace(props.theme, 'md')};
  min-width: 0;

  p { margin: 0; text-wrap: pretty; ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })} }
  .acts { display: grid; gap: ${props => themeSpace(props.theme, 'sm')}; }
  .more { justify-self: start; }
`

/* A line of the dialog of "Change store": the store compact, one under another */
export const SrOnly = styled.span`
  ${srOnlyCss}
`

export const ListTitle = styled.h2`
  margin: 0;
  ${props => headingText(props.theme, 'h4')}
`
