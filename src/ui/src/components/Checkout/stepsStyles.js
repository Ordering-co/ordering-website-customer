import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { blockStill, headingText, themeBorderStyle, themeBorderWidth, themeIconSize, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { srOnlyCss } from '~ui/src/styles/Rules'
import { CHECKOUT_COLUMNS_MIN, checkoutGap } from './checkoutTheme'

/* `steps` (implementation notes, design C): one question per screen with a big title, the named steps over it, the total and
   the next step always in reach, and a review with Change on each line. Every value is the theme's (the page's own
   shell, Container and its columns, stays in styles.js: the grid, the padding and the summary card are the
   checkout's). */

/* The named steps: a bar each with its name under it. A step already reached is a button that goes back to it
   (the facts can be touched); the one in work is bold over a primary bar; the rest wait. */
export const StepsNav = styled.nav`
  margin: 0 0 ${props => themeSpace(props.theme, 'xl')};
  ${props => blockStill(props.theme)}

  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(${props => props.$count}, minmax(0, 1fr));
    gap: ${props => themeSpace(props.theme, 'sm')};
  }
  li {
    min-width: 0;
  }
  .seg {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: ${props => themeSpace(props.theme, 'xs')};
    width: 100%;
    /* touch-target */ min-block-size: 44px;
    padding: ${props => themeSpace(props.theme, 'sm')} 0 ${props => themeSpace(props.theme, 'xs')};
    text-align: start;
  }
  button.seg {
    cursor: pointer;
  }
  .seg:focus-visible {
    outline: ${props => themeBorderWidth(props.theme, 'thick', { fixed: true })} solid ${props => themeColor(props.theme, 'primary')};
    outline-offset: ${props => themeBorderWidth(props.theme, 'thick', { fixed: true })};
  }
  .seg-bar {
    display: block;
    height: ${props => themeSpace(props.theme, 'xs')};
    border-radius: ${props => themeRadius(props.theme, 'full')};
    background: ${props => themeColor(props.theme, 'border')};
  }
  .seg-label {
    display: flex;
    /* a name on two lines keeps its mark on the first */
    align-items: flex-start;
    gap: ${props => themeSpace(props.theme, 'xs')};
    min-width: 0;
    overflow-wrap: anywhere;
    ${props => themeText(props.theme, 'caption', { props: ['size', 'line', 'weight'], weight: 600 })}
    color: ${props => themeColor(props.theme, 'text_muted')};
  }
  .seg-label svg {
    flex: none;
    width: ${props => themeIconSize(props.theme, 'sm')};
    height: ${props => themeIconSize(props.theme, 'sm')};
    margin-block-start: calc((1lh - ${props => themeIconSize(props.theme, 'sm')}) / 2);
  }
  .seg[data-state='done'] .seg-bar {
    background: ${props => themeColor(props.theme, 'success')};
  }
  .seg[data-state='done'] .seg-label {
    color: ${props => themeColor(props.theme, 'text')};
  }
  .seg[data-state='current'] .seg-bar {
    background: ${props => themeColor(props.theme, 'primary')};
  }
  .seg[data-state='current'] .seg-label {
    color: ${props => themeColor(props.theme, 'text')};
    ${props => themeText(props.theme, 'caption', { props: ['weight'], weight: 700 })}
  }
  .vh {
    ${srOnlyCss}
  }
`

/* The screen of a step: its question as the page's title (the focus goes there when the step changes, so it is
   read first), what it is for in one line, then its blocks one under the other. The parts a block holds bring
   their own section margins; the gap here is the one that counts. */
export const StepScreen = styled.section`
  min-width: 0;
  ${props => blockStill(props.theme)}

  .step-head {
    display: flex;
    flex-direction: column;
    gap: ${props => themeSpace(props.theme, 'xs')};
    margin: 0 0 ${props => themeSpace(props.theme, 'xl')};
  }
  .step-title {
    margin: 0;
    overflow-wrap: anywhere;
    ${props => headingText(props.theme, 'h1')}
    color: ${props => themeColor(props.theme, 'text')};
  }
  .step-title:focus {
    outline: none;
  }
  .step-sub {
    margin: 0;
    overflow-wrap: anywhere;
    ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })}
    color: ${props => themeColor(props.theme, 'text_muted')};
  }
`

export const StepBlocks = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${props => checkoutGap(props.theme)};
  min-width: 0;

  && > * {
    margin-top: 0;
    margin-bottom: 0;
  }
`

/* The review: one line per fact (what it says, its value, Change), the lines between rules of the theme's border */
export const ReviewList = styled.dl`
  margin: 0;
  border-top: ${props => themeBorderWidth(props.theme, 'thin')} ${props => themeBorderStyle(props.theme)} ${props => themeColor(props.theme, 'border')};
  ${props => blockStill(props.theme)}

  .review-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: ${props => themeSpace(props.theme, 'lg')};
    align-items: center;
    padding: ${props => themeSpace(props.theme, 'md')} 0;
    border-bottom: ${props => themeBorderWidth(props.theme, 'thin')} ${props => themeBorderStyle(props.theme)} ${props => themeColor(props.theme, 'border')};
  }
  dt {
    grid-column: 1;
    margin: 0 0 ${props => themeSpace(props.theme, 'xxs')};
    ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
    color: ${props => themeColor(props.theme, 'text_muted')};
  }
  dd {
    margin: 0;
    min-width: 0;
  }
  dd.review-value {
    grid-column: 1;
    display: flex;
    flex-direction: column;
    gap: ${props => themeSpace(props.theme, 'xxs')};
    overflow-wrap: anywhere;
    ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })}
    color: ${props => themeColor(props.theme, 'text')};
  }
  dd.review-value b {
    ${props => themeText(props.theme, 'body', { props: ['weight'], weight: 600 })}
  }
  dd.review-value span {
    color: ${props => themeColor(props.theme, 'text_muted')};
  }
  dd.review-change {
    grid-column: 2;
    grid-row: 1 / span 2;
    justify-self: end;
  }
  .review-phone {
    font-variant-numeric: tabular-nums;
  }
`

/* What the review also shows on a screen with no column beside it: the lines of the order and its bill */
export const ReviewOrder = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${props => checkoutGap(props.theme)};
  margin-top: ${props => themeSpace(props.theme, 'xxl')};
  ${props => blockStill(props.theme)}

  && > * {
    margin-top: 0;
    margin-bottom: 0;
  }
`

/* The way on: what is still needed, then the total (a screen with no fixed bar) and the action. Back stays at the
   start, the action at the end, the total between; on a narrow screen the action takes the width left. */
export const StepActions = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'sm')};
  min-width: 0;
  ${props => blockStill(props.theme)}

  .actions-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${props => themeSpace(props.theme, 'md')} ${props => themeSpace(props.theme, 'lg')};
    min-width: 0;
  }
  .actions-go {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: ${props => themeSpace(props.theme, 'sm')};
  }
  @media (min-width: ${CHECKOUT_COLUMNS_MIN}px) {
    .actions-go {
      flex: 0 1 50%;
      margin-inline-start: auto;
    }
  }
`

/* Edit / Cancel of the details form, at the end of the question (the form has no heading of its own to carry them) */
export const DetailsActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${props => themeSpace(props.theme, 'sm')};
  ${props => blockStill(props.theme)}

  &:empty {
    display: none;
  }
`

export const StepActionsWide = styled(StepActions)`
  margin-top: ${props => themeSpace(props.theme, 'xxl')};
`

export const TotalReadout = styled.p`
  margin: 0;
  flex: none;
  max-width: 46%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  ${props => blockStill(props.theme)}

  .total-label {
    ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
    color: ${props => themeColor(props.theme, 'text_muted')};
  }
  .total-amount {
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    ${props => themeText(props.theme, 'body', { props: ['size', 'line', 'weight'], weight: 700 })}
    color: ${props => themeColor(props.theme, 'text')};
  }
`

/* The label of Next / Back with its arrow, which turns with the direction of the text */
export const ArrowLabel = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'xs')};
`
