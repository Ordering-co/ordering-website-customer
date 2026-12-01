import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import {
  blockStill,
  headingText,
  themeBorderStyle,
  themeBorderWidth,
  themeIconSize,
  themeRadius,
  themeShadow,
  themeSpace,
  themeText
} from '~/utils/themeTokens'
import { cardBoxCss } from '~ui/src/styles/Card'
import { alertAttrs, alertCss } from '~ui/src/styles/Alert'
import { focusRingCss } from '~ui/src/styles/Focus'
import { phone, wrapText } from '../parts'

/* The wallet of saved cards (`wallet`, implementation notes): each card drawn as a card, the one the customer looks at in a card
   of its own beside the wallet (a sheet on a phone), and "Add card" as the last, blank one. Colors, radius, border and
   shadow are the theme's; the default card takes the primary color, an expired one is struck. */

export const WalletRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
  ${blockStill}
`

/* What expired, on top, with the way to the card */
export const Notice = styled.div.attrs(alertAttrs('warning'))`
  ${({ theme }) => alertCss(theme, 'warning')}
  flex-wrap: wrap;
  align-items: center;

  > p {
    flex: 1 1 0;
    min-width: min(100%, 16ch);
    ${wrapText}
  }
`

/* The wallet and, from the tablet up, the card's own card beside it */
export const Layout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  align-items: start;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};

  ${phone} {
    grid-template-columns: minmax(0, 1fr);
  }
`

export const Cards = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 22ch), 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  margin: 0;
  padding: 0;
  list-style: none;

  > li {
    display: flex;
    min-width: 0;
  }
`

const FACE_RATIO = '8 / 5'

/* A card: its frame paints it (the theme's surface, border, radius and shadow; the default one takes the primary color; an
   expired one loses its color and its number is struck) and the base Button, as plain, is the control that fills it. */
export const Face = styled.div`
  box-sizing: border-box;
  display: grid;
  width: 100%;
  aspect-ratio: ${FACE_RATIO};
  border: ${({ theme }) => themeBorderWidth(theme, 'thin', { fixed: true })} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  box-shadow: ${({ theme }) => themeShadow(theme, 'sm')};
  ${wrapText}

  &[data-default='true'] {
    background: ${({ theme }) => themeColor(theme, 'primary')};
    border-color: ${({ theme }) => themeColor(theme, 'primary')};
    color: ${({ theme }) => themeColor(theme, 'on_primary')};
  }

  &[data-status='expired'] {
    background: ${({ theme }) => themeColor(theme, 'surface')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    border-style: dashed;

    .number {
      text-decoration: line-through;
    }
  }

  &[data-selected='true'] {
    box-shadow: 0 0 0 ${({ theme }) => themeBorderWidth(theme, 'thick', { fixed: true })} ${({ theme }) => themeColor(theme, 'primary_text')};
  }
`

/* What the card says, laid out inside its control: brand and marks on top, the number, the brand's name and the expiry */
export const FaceBody = styled.span`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  width: 100%;
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  text-align: start;
  ${wrapText}

  .top,
  .bottom {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
  }

  .tags {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
    ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line', 'weight'], weight: 600 })}
  }

  .tags span {
    display: inline-flex;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'xs')};
  }

  .tags svg {
    flex: none;
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }

  .number {
    ${({ theme }) => headingText(theme, 'h4')}
    letter-spacing: inherit;
    color: inherit;
  }

  .bottom {
    ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  }
`

/* The last card: blank, with the way to add one */
export const Blank = styled.div`
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  aspect-ratio: ${FACE_RATIO};
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  border: ${({ theme }) => themeBorderWidth(theme, 'thin', { fixed: true })} dashed ${({ theme }) => themeColor(theme, 'border_strong')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};

  /* the blank card is narrow: its label wraps instead of ending in … (the button is already capped at its parent's width) */
  button span {
    min-width: 0;
    white-space: normal;
    text-align: center;
    ${wrapText}
  }
`

/* The card's own card: its data and what can be done with it */
export const Ficha = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
  ${({ theme }) => cardBoxCss(theme, 'card', { padding: true })}

  h2, h3 {
    margin: 0;
    ${({ theme }) => headingText(theme, 'h4')}
    ${wrapText}
  }

  dl {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'lg')};
    margin: 0;
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }

  dt {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
  }

  dd {
    margin: 0;
    ${wrapText}
  }

  .empty {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }
`

/* The question of the removal, in the card's own card */
export const Confirmation = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'danger_subtle')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${wrapText}

  p {
    margin: 0;
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }

  .title {
    ${({ theme }) => themeText(theme, 'label', { props: ['size', 'line', 'weight'] })}
  }

  .title:focus-visible {
    ${({ theme }) => focusRingCss(theme)}
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
  }
`
