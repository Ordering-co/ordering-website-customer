import styled, { css } from 'styled-components'
import { themeColor, withAlpha } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeBreakpoint.mjs'
import {
  headingText,
  pageGutter,
  themeBorderStyle,
  themeBorderWidth,
  themeIconSize,
  themeMedia,
  themeRadius,
  themeSize,
  themePart,
  themeSpace,
  themeText
} from '~/utils/themeTokens'
import { getThemeCss } from '~/utils/themeCss'
import { heroTitleShadow } from '~ui/src/components/HomeHero/styles'
import { srOnlyCss } from '~ui/src/styles/Rules'
import { stretchedLinkCss } from '~ui/src/styles/Card'
import { storeCardCss, storeCardLookCss } from '~ui/src/styles/Card/storeCard'
import { logoPlateCss } from '~ui/src/styles/Logo'

/* The home's `nearby` design (implementation notes, B «Stores in view»): a compact band with the address and the order type,
   and under it the stores near the visitor. Every value is the theme's; the pieces (Button, Chip, the order type
   bar) paint themselves. */

// From here the band and the list use two columns (the header's own cut for the order context)
const WIDE_MIN = 1024

const gutter = (props) => `${pageGutter(props.theme)}px`
const hairline = (props) => `${themeBorderWidth(props.theme, 'thin')} ${themeBorderStyle(props.theme)} ${themeColor(props.theme, 'border')}`

export const NearbyRoot = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  color: ${props => themeColor(props.theme, 'text')};
`

/* The band: a surface a step off the page, the title, the address as the main control and the order type */
export const Band = styled.section`
  background: ${props => themeColor(props.theme, 'surface_alt')};
  border-block-end: ${hairline};
`

export const BandInner = styled.div`
  box-sizing: border-box;
  display: grid;
  /* one column that can shrink: an address longer than the screen is cut with …, it never widens the page */
  grid-template-columns: minmax(0, 1fr);
  gap: ${props => themeSpace(props.theme, 'md')};
  min-width: 0;
  width: 100%;
  max-inline-size: 150ch;
  margin-inline: auto;
  padding: ${props => themeSpace(props.theme, 'lg')} ${gutter} ${props => themeSpace(props.theme, 'md')};

  @media (min-width: ${WIDE_MIN}px) {
    grid-template-columns: minmax(0, 2fr) auto;
    column-gap: ${props => themeSpace(props.theme, 'xl')};
    align-items: center;
    padding-block: ${props => themeSpace(props.theme, 'xl')} ${props => themeSpace(props.theme, 'lg')};

    h1 { grid-column: 1 / -1; }
    .address { grid-column: 1; }
    .order-row { grid-column: 2; }
    .note, .account { grid-column: 1 / -1; }
  }
`

export const BandTitle = styled.h1`
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
  text-wrap: balance;
  ${props => headingText(props.theme, 'h1')}
`

export const AddressField = styled.div`
  /* a flex container: the base Button's fullWidth is flex: 1 and min-width: 0, which needs a flex parent to take the width */
  display: flex;
  min-width: 0;

  /* the field is the base Button's box (components.input), with its own width, gap and alignment; only what is
     inside is laid out here */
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
    font-weight: 600;
  }
  .field-value.placeholder {
    color: ${props => themeColor(props.theme, 'text_muted')};
    font-weight: 400;
  }
  .field-action {
    flex: none;
    margin-inline-start: ${props => themeSpace(props.theme, 'md')};
    color: ${props => themeColor(props.theme, 'primary_text')};
    font-weight: 600;
  }
  svg {
    flex: none;
    width: ${props => themeIconSize(props.theme, 'md')};
    height: ${props => themeIconSize(props.theme, 'md')};
    color: ${props => themeColor(props.theme, 'primary_text')};
  }
`

export const OrderRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${props => themeSpace(props.theme, 'xs')} ${props => themeSpace(props.theme, 'lg')};
  min-width: 0;
`

export const Note = styled.p`
  display: flex;
  align-items: flex-start;
  gap: ${props => themeSpace(props.theme, 'sm')};
  margin: 0;
  color: ${props => themeColor(props.theme, 'text_muted')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
  text-wrap: pretty;

  svg {
    flex: none;
    margin-block-start: calc((1lh - ${props => themeIconSize(props.theme, 'sm')}) / 2);
    width: ${props => themeIconSize(props.theme, 'sm')};
    height: ${props => themeIconSize(props.theme, 'sm')};
  }
`

export const Account = styled.p`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 ${props => themeSpace(props.theme, 'sm')};
  margin: 0;
  color: ${props => themeColor(props.theme, 'text_muted')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
`

/* The body under the band */
export const Body = styled.div`
  box-sizing: border-box;
  width: 100%;
  max-inline-size: 150ch;
  margin-inline: auto;
  padding: ${props => themeSpace(props.theme, 'md')} ${gutter} ${props => themeSpace(props.theme, 'xl')};
  min-width: 0;
`

/* From 1024 px the body is two columns: the store types on the side and, beside them, the list (Order again, the
   stores, the closed ones, See all). Under it the types are the row of pills above the list. */
export const Layout = styled.div`
  min-width: 0;

  @media (min-width: ${WIDE_MIN}px) {
    display: grid;
    grid-template-columns: ${props => props.$single ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 4fr)'};
    column-gap: ${props => themeSpace(props.theme, 'xxl')};
    align-items: start;
  }
`

export const TypesCol = styled.aside`
  min-width: 0;

  @media (min-width: ${WIDE_MIN}px) {
    position: sticky;
    top: ${props => themeSpace(props.theme, 'lg')};
    max-block-size: calc(100dvh - 2 * ${props => themeSpace(props.theme, 'lg')});
    overflow-y: auto;
    padding-block: ${props => themeSpace(props.theme, 'md')};
  }
`

export const TypesTitle = styled.h2`
  margin: 0 0 ${props => themeSpace(props.theme, 'sm')};
  color: ${props => themeColor(props.theme, 'text_muted')};
  ${props => themeText(props.theme, 'label', { props: ['size', 'line', 'weight'] })}
`

export const TypesList = styled.div`
  /* a chip's placeholder is a box of the chip's size */
  .react-loading-skeleton {
    display: block;
  }
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${props => themeSpace(props.theme, 'sm')};
  min-width: 0;
`

export const TypesRow = styled.div`
  min-width: 0;
  margin-inline: calc(-1 * ${gutter});
  padding-inline: ${gutter};
  /* the types component keeps its own scroll; this only gives it the page's side space on a phone */
  @media (min-width: ${MOBILE_WEB_MAX_WIDTH}px) {
    margin-inline: 0;
    padding-inline: 0;
  }
`

export const ListHead = styled.div`
  display: flex;
  align-items: baseline;
  gap: ${props => themeSpace(props.theme, 'sm')};
  padding-block: ${props => themeSpace(props.theme, 'md')} ${props => themeSpace(props.theme, 'xs')};

  h2 {
    margin: 0;
    ${props => headingText(props.theme, 'h3')}
  }
  /* while the stores load: a box of the heading's own line */
  .react-loading-skeleton {
    display: block;
    line-height: inherit;
  }
  .count {
    color: ${props => themeColor(props.theme, 'text_muted')};
    font-variant-numeric: tabular-nums;
    ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })}
  }
`

export const Rows = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;

  display: grid;
  gap: ${props => themeSpace(props.theme, 'sm')};

  @media (min-width: ${WIDE_MIN}px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`

export const RowItem = styled.li`
  position: relative;
  min-width: 0;
`

/* A store: the listing's card (`storeCardCss`: logo, name and what it is, on the end the time and the fee, and the
   arrow). The name is the link that opens the store, stretched over the card. */
export const StoreRow = styled.article`
  ${props => storeCardCss(props.theme)}
  display: grid;
  /* the end column (time, fee) takes what it needs up to 30% of the row (the card's padding and arrow already take their share) and then wraps: the name always keeps its
     room, also with every text longer */
  grid-template-columns: ${props => themeSize(props.theme, 'xl')} minmax(0, 1fr) fit-content(30%) ${props => themeIconSize(props.theme, 'md')};
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
  min-width: 0;
  /* touch-target */ min-block-size: 44px;

  ${props => props.$closed && css`
    .name { color: ${themeColor(props.theme, 'text_muted')}; }
    .logo { opacity: 0.6; filter: grayscale(1); }
  `}

  .logo {
    box-sizing: border-box;
    display: grid;
    place-items: center;
    overflow: hidden;
    width: ${props => themeSize(props.theme, 'xl')};
    height: ${props => themeSize(props.theme, 'xl')};
    border-radius: ${props => themeRadius(props.theme, 'md')};
    background: ${props => themeColor(props.theme, 'surface_alt')};
    color: ${props => themeColor(props.theme, 'text_muted')};
    font-weight: 700;
    img { width: 100%; height: 100%; object-fit: cover; display: block; ${props => logoPlateCss(props.theme)} }
  }
  .mid { min-width: 0; }
  .name {
    margin: 0;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    ${props => themeText(props.theme, 'body', { props: ['size', 'line'], weight: 600 })}
  }
  /* the link covers the whole card, the ring of the theme around it */
  .name a { ${props => stretchedLinkCss(props.theme, 'business_card')} }
  .sub {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 ${props => themeSpace(props.theme, 'xs')};
    margin: 0;
    min-width: 0;
    color: ${props => themeColor(props.theme, 'text_muted')};
    ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
  }
  .rating {
    display: inline-flex;
    align-items: center;
    gap: ${props => themeSpace(props.theme, 'xxs')};
    color: ${props => themeColor(props.theme, 'text')};
    font-weight: 600;
    svg {
      width: ${props => themeIconSize(props.theme, 'sm')};
      height: ${props => themeIconSize(props.theme, 'sm')};
      color: ${props => themeColor(props.theme, 'rating')};
    }
  }
  .types { min-width: 6ch; overflow-wrap: anywhere; }
  /* «Featured»: a small label beside the types */
  .featured {
    padding: ${props => themeSpace(props.theme, 'xxs')} ${props => themeSpace(props.theme, 'xs')};
    border-radius: ${props => themeRadius(props.theme, 'sm')};
    background: ${props => themeColor(props.theme, 'surface_alt')};
    color: ${props => themeColor(props.theme, 'text')};
    white-space: nowrap;
  }
  /* the store's own ribbon (text and color from the dashboard; the color and its legible text are set inline) */
  .ribbon {
    justify-self: start;
    margin-block-start: ${props => themeSpace(props.theme, 'xs')};
    padding: ${props => themeSpace(props.theme, 'xxs')} ${props => themeSpace(props.theme, 'sm')};
    max-inline-size: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    border-radius: ${props => themeRadius(props.theme, 'sm')};
    background: ${props => themeColor(props.theme, 'primary')};
    color: ${props => themeColor(props.theme, 'on_primary')};
    font-weight: 600;
    ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
  }
  .ribbon[data-capsule] { border-radius: ${props => themeRadius(props.theme, 'full')}; }
  .mid { display: grid; justify-items: start; }
  .end {
    display: grid;
    justify-items: end;
    align-content: center;
    gap: ${props => themeSpace(props.theme, 'xxs')};
    min-width: 0;
    text-align: end;
    font-variant-numeric: tabular-nums;
    ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
  }
  .time {
    color: ${props => themeColor(props.theme, 'text')};
    font-weight: 600;
    ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })}
  }
  .fee { color: ${props => themeColor(props.theme, 'text_muted')}; overflow-wrap: anywhere; }
  .fee.free { color: ${props => themeColor(props.theme, 'success_text')}; font-weight: 600; }
  .approx { font-weight: 400; color: ${props => themeColor(props.theme, 'text_muted')}; }
  .closed-label { color: ${props => themeColor(props.theme, 'text_muted')}; font-weight: 600; }
  /* a store outside the area: it says so instead of a time and a fee it cannot know */
  .out {
    padding: ${props => themeSpace(props.theme, 'xxs')} ${props => themeSpace(props.theme, 'sm')};
    border: ${hairline};
    border-radius: ${props => themeRadius(props.theme, 'sm')};
    background: ${props => themeColor(props.theme, 'surface_alt')};
    color: ${props => themeColor(props.theme, 'text_muted')};
    font-weight: 600;
    text-align: center;
  }
`

export const ClosedGroup = styled.div`
  margin-block-start: ${props => themeSpace(props.theme, 'lg')};
`

export const SeeAll = styled.div`
  .react-loading-skeleton {
    display: block;
  }
  display: flex;
  justify-content: center;
  padding-block-start: ${props => themeSpace(props.theme, 'xl')};

  @media (min-width: ${WIDE_MIN}px) {
    justify-content: flex-start;
  }
`

/* Empty and error states: what happens, and what to do next */
export const StateBox = styled.div`
  display: grid;
  justify-items: start;
  gap: ${props => themeSpace(props.theme, 'md')};
  max-inline-size: 60ch;
  padding-block: ${props => themeSpace(props.theme, 'xl')};

  .ill {
    display: grid;
    place-items: center;
    width: ${props => themeSize(props.theme, 'xl')};
    height: ${props => themeSize(props.theme, 'xl')};
    border-radius: ${props => themeRadius(props.theme, 'full')};
    background: ${props => themeColor(props.theme, 'surface_alt')};
    color: ${props => themeColor(props.theme, 'text_muted')};
    svg {
      width: ${props => themeIconSize(props.theme, 'lg')};
      height: ${props => themeIconSize(props.theme, 'lg')};
    }
  }
  h2 { margin: 0; ${props => headingText(props.theme, 'h3')} }
  p { margin: 0; color: ${props => themeColor(props.theme, 'text_muted')}; ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })} text-wrap: pretty; }
  .acts { display: flex; flex-wrap: wrap; gap: ${props => themeSpace(props.theme, 'md')}; }
`

/* Loading: the final layout in placeholders (react-loading-skeleton, as the rest of the app), so nothing moves when the
   stores arrive */
export const SkeletonRow = styled.div`
  ${props => storeCardLookCss(props.theme)}
  display: grid;
  grid-template-columns: ${props => themeSize(props.theme, 'xl')} minmax(0, 1fr) ${props => themeMedia(props.theme, '3xs')};
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'md')};
  min-block-size: ${props => themeSize(props.theme, 'xl')};
  .lines { display: grid; gap: ${props => themeSpace(props.theme, 'sm')}; }
`

export const SrOnly = styled.span`
  ${srOnlyCss}
`

/* «Order again»: a discreet row above the list (not a card with a shadow): the last order's store, what it was and the
   button that repeats it */
export const ReorderRow = styled.section`
  box-sizing: border-box;
  display: grid;
  grid-template-columns: ${props => themeSize(props.theme, 'xl')} minmax(0, 1fr) auto;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'md')};
  margin-block-start: ${props => themeSpace(props.theme, 'md')};
  padding: ${props => themeSpace(props.theme, 'md')};
  border: ${hairline};
  border-radius: ${props => themeRadius(props.theme, 'md')};
  background: ${props => themeColor(props.theme, 'surface')};

  @media (min-width: ${WIDE_MIN}px) {
    max-inline-size: 72ch;
  }

  .logo {
    box-sizing: border-box;
    display: grid;
    place-items: center;
    overflow: hidden;
    width: ${props => themeSize(props.theme, 'xl')};
    height: ${props => themeSize(props.theme, 'xl')};
    border-radius: ${props => themeRadius(props.theme, 'md')};
    background: ${props => themeColor(props.theme, 'surface_alt')};
    color: ${props => themeColor(props.theme, 'text_muted')};
    font-weight: 700;
    img { width: 100%; height: 100%; object-fit: cover; display: block; ${props => logoPlateCss(props.theme)} }
  }
  .text { display: grid; min-width: 0; }
  .error {
    grid-column: 1 / -1;
    margin: 0;
    color: ${props => themeColor(props.theme, 'danger_text')};
    ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
  }
  h2 {
    margin: 0;
    color: ${props => themeColor(props.theme, 'text_muted')};
    ${props => themeText(props.theme, 'caption', { props: ['size', 'line'], weight: 600 })}
  }
  .store { overflow-wrap: anywhere; ${props => themeText(props.theme, 'body', { props: ['size', 'line'], weight: 600 })} }
  .facts { color: ${props => themeColor(props.theme, 'text_muted')}; font-variant-numeric: tabular-nums; ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })} }
`

/* The site's face : a low strip with the banner's photo (images.home_hero, the phone's home_hero_mobile),
   the site's name and its description. It reads the banner's own values (the veil, the title's color and shadow), so the
   text is as legible over any photo as the banner's title; without a photo it is a band of the primary color. */
const heroBase = (theme) => getThemeCss(theme, 'home_hero').base
// The radius of a tall box (the strip, the notice): the theme's large surface (the modal's own radius), not Identity's
// level, which a pill identity makes 9999px, and a box that tall would be an ellipse
const surfaceRadius = (props) => themeRadius(props.theme, 'xxl', 'modal')
const SCRIM_START = 0.55
const SCRIM_END = 0.15

export const Strip = styled.section`
  position: relative;
  isolation: isolate;
  box-sizing: border-box;
  display: flex;
  align-items: flex-end;
  overflow: hidden;
  margin-block-start: ${props => themeSpace(props.theme, 'md')};
  padding: ${props => themeSpace(props.theme, 'xxl')} ${props => themeSpace(props.theme, 'lg')} ${props => themeSpace(props.theme, 'lg')};
  border-radius: ${surfaceRadius};
  background-color: ${props => themeColor(props.theme, 'primary')};
  color: ${props => themeColor(props.theme, 'on_primary')};

  @media (min-width: ${MOBILE_WEB_MAX_WIDTH}px) {
    padding-inline: ${props => themeSpace(props.theme, 'xl')};
  }

  ${props => props.$photo && css`
    background-repeat: no-repeat;
    background-size: cover;
    background-position: center 40%;
    ${themePart(props.theme, 'home_hero', { color: 'base.title_color' })}

    /* the store's veil, then the scrim: the text reads over any photo, to the end where it starts */
    &::before,
    &::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: -1;
      pointer-events: none;
    }
    &::before { background-color: ${heroBase(props.theme).overlay}; }
    &::after {
      background: linear-gradient(
        to ${props.theme.rtl ? 'left' : 'right'},
        ${withAlpha(themeColor(props.theme, 'overlay'), SCRIM_START)},
        ${withAlpha(themeColor(props.theme, 'overlay'), SCRIM_END)}
      );
    }
    h2, p { ${heroTitleShadow(props.theme)} }
  `}

  .text { display: grid; gap: ${props => themeSpace(props.theme, 'xs')}; min-width: 0; max-inline-size: 60ch; }
  h2 { margin: 0; overflow-wrap: anywhere; text-wrap: balance; ${props => headingText(props.theme, 'h2')} color: inherit; }
  p { margin: 0; overflow-wrap: anywhere; text-wrap: pretty; color: inherit; ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })} }
`

/* Why there are no stores (or few) here and what to do: the notice before the site's other stores */
export const Callout = styled.section`
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${props => themeSpace(props.theme, 'md')};
  margin-block-start: ${props => themeSpace(props.theme, 'md')};
  padding: ${props => themeSpace(props.theme, 'lg')};
  border: ${hairline};
  border-radius: ${surfaceRadius};
  background: ${props => themeColor(props.theme, 'surface')};

  .ill {
    display: none;
    place-items: center;
    width: ${props => themeSize(props.theme, 'xl')};
    height: ${props => themeSize(props.theme, 'xl')};
    border-radius: ${props => themeRadius(props.theme, 'full')};
    background: ${props => themeColor(props.theme, 'surface_alt')};
    color: ${props => themeColor(props.theme, 'text_muted')};
    svg {
      width: ${props => themeIconSize(props.theme, 'lg')};
      height: ${props => themeIconSize(props.theme, 'lg')};
    }
  }
  .text { display: grid; gap: ${props => themeSpace(props.theme, 'xs')}; min-width: 0; }
  h2 { margin: 0; ${props => headingText(props.theme, 'h3')} }
  p { margin: 0; color: ${props => themeColor(props.theme, 'text_muted')}; ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })} text-wrap: pretty; }
  .acts { display: flex; flex-wrap: wrap; gap: ${props => themeSpace(props.theme, 'md')}; }
  .acts > * { flex: 1 1 auto; }

  @media (min-width: ${MOBILE_WEB_MAX_WIDTH}px) {
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    column-gap: ${props => themeSpace(props.theme, 'lg')};
    .ill { display: grid; }
    .acts > * { flex: none; }
  }
`

/* The site's other stores, outside the visitor's area, by city */
export const Catalog = styled.section`
  margin-block-start: ${props => themeSpace(props.theme, 'xl')};

  h2 { margin: 0; ${props => headingText(props.theme, 'h3')} }
  .note {
    margin: ${props => themeSpace(props.theme, 'xs')} 0 0;
    color: ${props => themeColor(props.theme, 'text_muted')};
    ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
    text-wrap: pretty;
  }
`

export const CityGroup = styled.div`
  margin-block-start: ${props => themeSpace(props.theme, 'md')};
`

export const CityHead = styled.div`
  display: flex;
  align-items: baseline;
  gap: ${props => themeSpace(props.theme, 'sm')};
  padding-block: ${props => themeSpace(props.theme, 'sm')};
  border-block-end: ${props => themeBorderWidth(props.theme, 'thick')} ${props => themeBorderStyle(props.theme)} ${props => themeColor(props.theme, 'text')};

  h3 { margin: 0; overflow-wrap: anywhere; ${props => headingText(props.theme, 'h4')} }
  .count { color: ${props => themeColor(props.theme, 'text_muted')}; font-variant-numeric: tabular-nums; ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })} }
`

/* The window of a store outside the area: what it means and the two ways on */
export const OutsideBody = styled.div`
  display: grid;
  gap: ${props => themeSpace(props.theme, 'md')};

  p { margin: 0; ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })} text-wrap: pretty; }
  .acts { display: grid; gap: ${props => themeSpace(props.theme, 'md')}; }
`
