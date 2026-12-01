import styled, { css } from 'styled-components'

import { themeColor, primaryText } from '~/utils/themeColors'
import { blockStill, headingText, themeBorderWidth, themeIconSize, themePart, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { getThemeCss } from '~/utils/themeCss'
import { ORDER_DETAILS } from '~/utils/orderTheme'
import { cardBoxCss } from '~ui/src/styles/Card'
import { badgeCss } from '~ui/src/styles/Badge'
import { pageContainerRules } from '~ui/src/styles/Page'

/* What the three designs of the order's page share (components.order_details.base.template): the status in
   plain words, four steps, the timeline, the customer's details, the invitation to create an account and the
   actions after the order. Every value is the theme's: its space, radius, colors, text levels and the card and
   progress components. The geometry is a multiple of a space or a level of `components.media`. */

// From this width (px) the receipt and the live design put their two columns side by side
export const DESIGN_WIDE = 900

export const wide = (rules) => css`
  @media (min-width: ${DESIGN_WIDE}px) {
    ${rules}
  }
`

const cardPad = (theme) => `
  box-sizing: border-box;
  padding: ${themeSpace(theme, 'lg')};
  @media (min-width: 768px) { padding: ${themeSpace(theme, 'xl')}; }
`

/** A card of the theme (`components.card`) with its inner space. */
export const DesignCard = styled.section`
  ${({ theme }) => cardBoxCss(theme, 'card')}
  ${({ theme }) => cardPad(theme)}
  min-width: 0;
  ${({ theme }) => blockStill(theme)}
`

export const Caption = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
  overflow-wrap: anywhere;
`

export const SectionTitle = styled.h2`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => headingText(theme, 'h3')}
`

/* The page of the receipt and the live designs: the account pages' box, its blocks a space apart. */
export const DesignPage = styled.div`
  ${({ theme }) => pageContainerRules(theme)}
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => blockStill(theme)}
`

export const Columns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  align-items: start;
  ${({ theme }) => wide(css`
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    gap: ${themeSpace(theme, 'xxl')};
  `)}
`

export const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  min-width: 0;
`

/* The status, in the customer's words. The band is a quiet fill of the status' color: the primary while the
   order goes on, the success when it is ready or done, the danger when it did not go through. */
const TONES = { primary: 'primary_subtle', success: 'success_subtle', danger: 'danger_subtle' }
const TONE_TEXT = { primary: 'primary_text', success: 'success_text', danger: 'danger_text' }

export const toneFill = (theme, tone) => themeColor(theme, TONES[tone] || TONES.primary)
export const toneText = (theme, tone) => themeColor(theme, TONE_TEXT[tone] || TONE_TEXT.primary)
export const toneStrong = (theme, tone) => themeColor(theme, tone === 'primary' ? 'primary' : tone)

export const StatusBand = styled.header`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  background: ${({ theme, $tone }) => toneFill(theme, $tone)};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => wide(css`
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: ${themeSpace(theme, 'xxl')};
    padding: ${themeSpace(theme, 'xxl')};
  `)}
  ${({ theme }) => blockStill(theme)}
`

export const StatusText = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  min-width: 0;
`

export const StatusMark = styled.span`
  display: inline-grid;
  place-items: center;
  box-sizing: border-box;
  width: ${({ theme }) => themeIconSize(theme, 'lg')};
  height: ${({ theme }) => themeIconSize(theme, 'lg')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xs')};
  padding: ${({ theme }) => themeSpace(theme, 'xs')};
  border-radius: 50%;
  background: ${({ theme, $tone }) => toneStrong(theme, $tone)};
  color: ${({ theme, $tone }) => themeColor(theme, $tone === 'primary' ? 'on_primary' : `on_${$tone}`)};
  svg { width: 100%; height: 100%; }
`

export const StatusTitle = styled.h1`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => headingText(theme, 'h1')}
  overflow-wrap: anywhere;
  text-wrap: balance;
`

export const StatusSub = styled.p`
  margin: 0;
  max-width: 60ch;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body')}
`

/* The estimated time: the biggest text of the page, its minutes and its meaning beside it. */
export const TimeCard = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  box-sizing: border-box;
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  flex-shrink: 0;
  ${({ theme }) => blockStill(theme)}
`

export const BigTime = styled.span`
  color: ${({ theme, $tone }) => ($tone ? toneText(theme, $tone) : themeColor(theme, 'text'))};
  ${({ theme }) => headingText(theme, 'h1')}
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`

export const TimeMeaning = styled.span`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  min-width: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
  strong {
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'weight'], weight: 600 })}
  }
`

/* the time and, under it, the minutes */
export const EstimateWrap = styled.span`
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
`

export const Pill = styled.span`
  ${({ theme, $variant }) => badgeCss(theme, { variant: $variant || 'primary', size: 'md' })}
`

/* The four steps as segments of the progress bar (`components.progress`: its track, its fill, its radius and the
   size `components.order_details.base.progress_size` says). The step that is going is filled halfway. */
const segmentLook = (theme, size) => {
  const view = getThemeCss(theme, 'progress')
  const sizes = view.sizes
  return { ...view.base, height: (sizes[size] || sizes.md).height }
}

export const Segments = styled.ol`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  margin: 0;
  padding: 0;
  list-style: none;
`

export const Segment = styled.li`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  &::before {
    content: '';
    display: block;
    box-sizing: border-box;
    height: ${({ theme, $size }) => segmentLook(theme, $size).height};
    border-radius: ${({ theme, $size }) => segmentLook(theme, $size).radius};
    background: ${({ theme, $size, $state }) => {
      const look = segmentLook(theme, $size)
      return $state === 'done' ? look.fill : $state === 'now' ? `linear-gradient(to ${theme.rtl ? 'left' : 'right'}, ${look.fill} 50%, ${look.track} 50%)` : look.track
    }};
  }
`

export const SegmentLabel = styled.span`
  color: ${({ theme, $state }) => themeColor(theme, $state === 'todo' ? 'text_muted' : 'text')};
  ${({ theme, $state }) => themeText(theme, 'caption', { props: ['size', 'line', 'weight'], weight: $state === 'now' ? 700 : 400 })}
  overflow-wrap: anywhere;
`

/* The timeline: the steps in a column, each with its dot, its name and the time it happened. A done step is the
   success color, the one that is going the primary, the ones to come the theme's border. */
export const Timeline = styled.ol`
  margin: 0;
  padding: 0;
  list-style: none;
`

const DOT = ({ theme }) => themeIconSize(theme, 'md')

export const TimelineStep = styled.li`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  padding: 0 0 ${({ theme }) => themeSpace(theme, 'lg')} 0;
  padding-inline-start: calc(${DOT} + ${({ theme }) => themeSpace(theme, 'md')});
  ${({ theme }) => themeText(theme, 'body')}
  color: ${({ theme, $state }) => themeColor(theme, $state === 'todo' ? 'text_muted' : 'text')};
  &:last-child { padding-bottom: 0; }
  /* the line to the next step: done up to here is the success color */
  &:not(:last-child)::before {
    content: '';
    position: absolute;
    inset-inline-start: calc(${DOT} / 2);
    margin-inline-start: calc(${({ theme }) => themeBorderWidth(theme, 'thick', { fixed: true })} / -2);
    top: ${DOT};
    bottom: 0;
    width: ${({ theme }) => themeBorderWidth(theme, 'thick', { fixed: true })};
    background: ${({ theme, $state }) => themeColor(theme, $state === 'done' ? 'success' : 'border')};
  }
`

export const TimelineDot = styled.span`
  position: absolute;
  inset-inline-start: 0;
  top: 0;
  box-sizing: border-box;
  display: grid;
  place-items: center;
  width: ${DOT};
  height: ${DOT};
  border-radius: 50%;
  border: ${({ theme }) => themeBorderWidth(theme, 'thick', { fixed: true })} solid ${({ theme, $state }) => themeColor(theme, $state === 'done' ? 'success' : $state === 'now' ? 'primary' : 'border_strong')};
  background: ${({ theme, $state }) => ($state === 'done' ? themeColor(theme, 'success') : themeColor(theme, 'surface'))};
  color: ${({ theme }) => themeColor(theme, 'on_success')};
  svg { width: 70%; height: 70%; }
  ${({ theme, $state }) => $state === 'now' && css`
    box-shadow: 0 0 0 ${themeSpace(theme, 'xs')} ${themeColor(theme, 'primary_subtle')};
    &::after {
      content: '';
      width: 40%;
      height: 40%;
      border-radius: 50%;
      background: ${themeColor(theme, 'primary')};
    }
  `}
`

export const TimelineRow = styled.span`
  display: flex;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  b {
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'weight'], weight: 600 })}
    color: ${({ theme, $state }) => ($state === 'now' ? primaryText(theme) : 'inherit')};
  }
  time {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
`

export const NextLine = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body')}
  overflow-wrap: anywhere;
`

/* The next step, said once under the steps: a quiet surface, not a card of its own */
export const NextBox = styled(NextLine)`
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
`

/* A row of actions with a name (call, message, help, directions). Each control keeps its own cell, so a
   narrow row wraps the next button instead of painting them on top of each other. A missing phone or
   messages simply omits that cell. */
export const ActionRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  > div {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    max-width: 100%;
    /* touch-target */ min-inline-size: 44px;
    /* touch-target */ min-block-size: 44px;
  }
  ${({ $grid, theme }) => $grid && css`
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    /* with room, each action has the width of its name (and grows to fill the row), and the row wraps when they do not fit: a
       name never ends over its neighbor, whatever the theme's text or the customer's text size */
    ${wide(css`
      display: flex;
      flex-wrap: wrap;
      > div { flex: 1 1 auto; }
    `)}
    > * { min-width: 0; }
    gap: ${themeSpace(theme, 'sm')};
  `}
  ${({ theme }) => blockStill(theme)}
`

/* The details of who ordered: the name first and big, then one row per detail (label above, value). */
export const CustomerBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
`

export const CustomerName = styled.h2`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => headingText(theme, 'h3')}
  overflow-wrap: anywhere;
`

export const DetailList = styled.dl`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: 0;
  padding: 0;
`

export const DetailRow = styled.div`
  min-width: 0;
  dt {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption')}
  }
  dt svg {
    flex-shrink: 0;
    width: ${({ theme }) => themeIconSize(theme, 'md')};
    height: ${({ theme }) => themeIconSize(theme, 'md')};
  }
  dd {
    margin: 0;
    padding-inline-start: calc(${({ theme }) => themeIconSize(theme, 'md')} + ${({ theme }) => themeSpace(theme, 'md')});
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'body')}
    overflow-wrap: anywhere;
    span { display: block; }
  }
`

/* A notice of the order (it was cloned, the driver has another order first): a quiet surface under the status */
export const NoticeBox = styled.p`
  margin: 0;
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body')}
  overflow-wrap: anywhere;
`

/* The receipt: a card of the theme with the products and the bill inside, flush */
export const ReceiptBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
`

/* The invitation to create an account, in the page: a surface of its own, the primary's quiet fill. */
export const InviteCard = styled.section`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  background: ${({ theme, $done }) => themeColor(theme, $done ? 'success_subtle' : 'primary_subtle')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  h2 {
    margin: 0;
    ${({ theme }) => headingText(theme, 'h4')}
  }
  p {
    margin: 0;
    ${({ theme }) => themeText(theme, 'body')}
  }
  form {
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
  }
  label {
    ${({ theme }) => themeText(theme, 'label')}
  }
  ${({ theme }) => blockStill(theme)}
`

export const FieldHint = styled.p`
  && {
    color: ${({ theme, $error }) => themeColor(theme, $error ? 'danger_text' : 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption')}
  }
`

/* The rating and the buttons after the order: reorder first. */
export const FinishBox = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`

/* The map of the live design: the theme's map height, a quiet surface behind the image so a map that does not
   load leaves a calm block, not a hole. */
export const MapBox = styled.div`
  position: relative;
  overflow: hidden;
  isolation: isolate;
  width: 100%;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  ${({ theme }) => themePart(theme, ORDER_DETAILS, { height: 'base.map_height' })}
  /* beside the sheet the map takes the height of the window under the header */
  ${({ theme }) => wide(css`
    height: calc(100dvh - var(--header-height, 0px) - ${themeSpace(theme, 'xl')});
  `)}
  > div:not([data-map-placeholder]) { position: relative; }
  > div:not([data-map-placeholder]), > div > div, img {
    display: block;
    width: 100% !important;
    height: 100% !important;
    object-fit: cover;
  }
`

export const MapPlaceholder = styled.div`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: ${({ theme }) => themeColor(theme, 'text_disabled')};
  svg {
    width: ${({ theme }) => themeIconSize(theme, 'lg')};
    height: ${({ theme }) => themeIconSize(theme, 'lg')};
  }
`

/* The live design: the map and, over it, a sheet. On a phone the sheet rises over the map's end; from the wide
   cut the map is a column that sticks under the header and the sheet is the other. Without a map the sheet is
   a card in a centered column. */
export const LivePage = styled.div`
  box-sizing: border-box;
  width: 100%;
  display: flex;
  flex-direction: column;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme, $map }) => $map
    ? wide(css`
      display: grid;
      grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
      align-items: start;
      padding: 0 ${themeSpace(theme, 'xl')} ${themeSpace(theme, 'xl')};
      column-gap: ${themeSpace(theme, 'xl')};
    `)
    : css`
      ${pageContainerRules(theme)}
      max-width: 72ch;
    `}
  ${({ theme }) => blockStill(theme)}
`

export const LiveMap = styled.div`
  position: relative;
  ${wide(css`
    position: sticky;
    top: var(--header-height, 0px);
    border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
    overflow: hidden;
  `)}
`

export const Sheet = styled.div`
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')} ${({ theme }) => themeRadius(theme, 'xl')} 0 0;
  /* it rises over the map's end */
  margin-top: ${({ theme, $map }) => ($map ? `calc(-1 * ${themeSpace(theme, 'xl')})` : '0')};
  ${({ theme, $map }) => !$map && cardBoxCss(theme, 'card')}
  ${({ theme, $map }) => $map && wide(css`
    margin-top: 0;
    border-radius: ${themeRadius(theme, 'lg')};
    ${cardBoxCss(theme, 'card')}
  `)}
  min-width: 0;
  ${({ theme }) => blockStill(theme)}
`

export const SheetTime = styled.div`
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const DriverRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  box-sizing: border-box;
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  border: ${({ theme }) => themeBorderWidth(theme, 'thin', { fixed: true })} solid ${({ theme }) => themeColor(theme, 'border')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  > div:first-child > div {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    ${({ theme }) => themeText(theme, 'caption')}
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    strong {
      color: ${({ theme }) => themeColor(theme, 'text')};
      ${({ theme }) => themeText(theme, 'body', { props: ['size', 'weight'], weight: 600 })}
      overflow-wrap: anywhere;
    }
  }
`

export const DriverWho = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
`

export const PickupCode = styled.div`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  border: ${({ theme }) => themeBorderWidth(theme, 'thin', { fixed: true })} dashed ${({ theme }) => themeColor(theme, 'border_strong')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  text-align: center;
  strong {
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => headingText(theme, 'h2')}
    overflow-wrap: anywhere;
  }
`

/* A row of the sheet that opens (the order and its total): the whole row is a plain base Button, a hairline
   above it; its parts sit in one line, the name taking the room */
export const FoldRow = styled.div`
  border-top: ${({ theme }) => themeBorderWidth(theme, 'thin', { fixed: true })} solid ${({ theme }) => themeColor(theme, 'border')};
  padding: ${({ theme }) => themeSpace(theme, 'xs')} 0;
`

export const FoldName = styled.span`
  flex: 1;
  min-width: 0;
  margin: 0 ${({ theme }) => themeSpace(theme, 'md')};
  text-align: start;
  white-space: normal;
  overflow-wrap: anywhere;
  ${({ theme }) => themeText(theme, 'body')}
`

export const FoldTotal = styled.span`
  margin-inline-end: ${({ theme }) => themeSpace(theme, 'md')};
  font-variant-numeric: tabular-nums;
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'weight'], weight: 600 })}
`
