import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { srOnlyCss } from '~ui/src/styles/Rules'
import { themeBorderStyle, themeBorderWidth, themeMedia, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'

// The layout of the website's announcement modals . Every value is the theme's: the surface (Dialog on a
// desktop, Sheet on a phone) and the buttons are base pieces; what is here is the composition inside them. The Dialog is
// `flush` (no padding of its own), so each part pads itself and an image reaches the edges. The Sheet keeps the modal's
// padding (it clears the grab bar and the safe area), so on a phone the parts sit inside it and an image is a rounded card.

const space = (theme, level) => themeSpace(theme, level)
// on a phone the picture or panel is a card inside the sheet's padding; on a desktop it reaches the edges
const card = ({ theme, $mobile }) => ($mobile ? `border-radius: ${themeRadius(theme, 'lg')};` : '')
// a line that draws a shape (a perforation, a divider) keeps its width whatever the store's border setting
const line = (theme, color = 'border') => `${themeBorderWidth(theme, 'thin', { fixed: true })} ${themeBorderStyle(theme)} ${themeColor(theme, color)}`
// the room the close button and the sheet's grab bar take at the top, when no image fills it
const TOP_CLEAR = (theme) => `calc(${space(theme, 'xxxl')} + ${space(theme, 'md')})`
// a photo is a fluid box: it keeps its ratio and never takes more than a third of a short window
const photo = (ratio) => `
  width: 100%;
  aspect-ratio: ${ratio};
  max-height: 36dvh;
`

export const Frame = styled.div`
  outline: none;
  display: flex;
  flex-direction: column;
  min-width: 0;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body')}
  ${({ theme, $mobile }) => ($mobile ? `gap: ${space(theme, 'md')};` : '')}
`

/**
 * Layout of the desktop's close button: no height of its own, so it floats over the picture at the top end, and sticky, so
 * it stays there while a short window scrolls the content (the sheet's own close is the piece's, outside the scroll).
 */
export const CloseSlot = styled.div`
  position: sticky;
  top: ${({ theme }) => space(theme, 'md')};
  z-index: 2;
  display: flex;
  justify-content: flex-end;
  height: 0;
  padding-inline-end: ${({ theme }) => space(theme, 'md')};
`

/** The padded column of text and actions. `$clear`: nothing above it, so it leaves room for the close button. */
export const Body = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => space(theme, 'md')};
  min-width: 0;
  ${({ theme, $mobile, $clear }) => ($mobile
    ? ''
    : `padding: ${space(theme, 'xl')}; padding-top: ${$clear ? TOP_CLEAR(theme) : space(theme, 'xl')};`)}
  ${({ $center }) => $center && 'text-align: center; align-items: center;'}
`

export const Kicker = styled.span`
  ${({ theme }) => themeText(theme, 'label')}
  color: ${({ theme }) => themeColor(theme, 'primary_text')};
  overflow-wrap: anywhere;
`

export const Title = styled.h2`
  margin: 0;
  max-width: 100%;
  text-wrap: balance;
  overflow-wrap: anywhere;
  ${({ theme, $display }) => themeText(theme, $display ? 'display' : 'h2')}
`

export const Lead = styled.p`
  margin: 0;
  max-width: 100%;
  white-space: pre-line;
  overflow-wrap: anywhere;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body_lg')}
`

export const Hint = styled.p`
  margin: 0;
  text-align: center;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
`

export const Actions = styled.div`
  display: grid;
  gap: ${({ theme }) => space(theme, 'md')};
  justify-items: stretch;
  width: 100%;
  min-width: 0;
`

/** The link that leaves the modal: centered under the actions. */
export const Exit = styled.div`
  display: flex;
  justify-content: center;
`

export const Divider = styled.div`
  width: 100%;
  border-top: ${({ theme }) => line(theme, 'border_strong')};
`

/* 1 · app */

export const Stage = styled.div`
  display: flex;
  align-items: flex-end;
  justify-content: center;
  overflow: hidden;
  ${photo('16 / 10')}
  ${card}
  background: linear-gradient(180deg, ${({ theme }) => themeColor(theme, 'primary_subtle')}, ${({ theme }) => themeColor(theme, 'surface')});

  img {
    display: block;
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
`

export const Split = styled.div`
  display: grid;
  grid-template-columns: ${({ $side }) => ($side ? 'minmax(0, 2fr) minmax(0, 3fr)' : 'minmax(0, 1fr)')};
  ${({ theme, $mobile }) => ($mobile ? `gap: ${space(theme, 'md')};` : '')}
  min-width: 0;
`

/**
 * The brand panel of 1B: the site's logo on top and the picture below it, at the bottom edge. `$bare`: a logo and no
 * picture, so the logo is centered and the panel keeps no ratio of its own on a phone.
 */
export const Side = styled.div`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: ${({ $bare }) => ($bare ? 'center' : 'space-between')};
  gap: ${({ theme }) => space(theme, 'md')};
  overflow: hidden;
  padding: ${({ theme }) => space(theme, 'xl')} ${({ theme }) => space(theme, 'xl')} 0;
  ${({ $bare, theme }) => ($bare ? `padding-bottom: ${space(theme, 'xl')};` : '')}
  ${({ $mobile, $bare }) => ($mobile && !$bare ? photo('16 / 9') : '')}
  ${card}
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};

  img.art {
    display: block;
    flex: 1 1 0;
    min-height: 0;
    width: 100%;
    object-fit: contain;
    object-position: center bottom;
  }
`

/** The site's logo, on the plate the theme says it needs over the panel's color (none when it reads as it is). */
export const Brand = styled.div`
  align-self: ${({ $bare }) => ($bare ? 'center' : 'flex-start')};
  box-sizing: border-box;
  flex: none;
  max-width: 100%;
  height: ${({ theme }) => themeMedia(theme, '3xs')};
  padding: ${({ theme, $plate }) => ($plate ? space(theme, 'xs') : '0')};
  background: ${({ $plate }) => $plate || 'none'};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};

  img {
    display: block;
    height: 100%;
    width: auto;
    max-width: 100%;
    object-fit: contain;
  }
`

export const Perks = styled.ul`
  display: grid;
  gap: ${({ theme }) => space(theme, 'sm')};
  margin: 0;
  padding: 0;
  list-style: none;
  ${({ theme }) => themeText(theme, 'body_lg')}

  li {
    display: flex;
    align-items: baseline;
    gap: ${({ theme }) => space(theme, 'sm')};
    overflow-wrap: anywhere;
  }
`

export const Stores = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 14ch), 1fr));
  gap: ${({ theme }) => space(theme, 'md')};
  width: 100%;
`

export const QrRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => space(theme, 'lg')};
  text-align: start;
  width: 100%;

  p {
    margin: 0;
    min-width: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body')}
  }

  strong {
    display: block;
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'label')}
  }
`

export const QrBox = styled.div`
  flex: none;
  box-sizing: border-box;
  width: ${({ theme }) => themeMedia(theme, 'xs')};
  aspect-ratio: 1;
  background: ${({ theme }) => themeColor(theme, 'surface')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  border: ${({ theme }) => line(theme, 'border_strong')};
  border-radius: ${({ theme }) => themeRadius(theme, 'sm')};

  img {
    display: block;
    width: 100%;
    height: 100%;
  }
`

/* 2 · offer */

export const Banner = styled.div`
  overflow: hidden;
  ${photo('12 / 5')}
  ${card}

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`

export const TicketHead = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => space(theme, 'sm')};
  padding: ${({ theme }) => space(theme, 'xl')};
  padding-top: ${({ theme, $mobile }) => ($mobile ? space(theme, 'xl') : TOP_CLEAR(theme))};
  ${card}
  text-align: center;
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};

  h2,
  span {
    color: inherit;
  }

  p {
    margin: 0;
    white-space: pre-line;
    overflow-wrap: anywhere;
    ${({ theme }) => themeText(theme, 'body_lg')}
  }
`

export const Badge = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  height: ${({ theme }) => themeMedia(theme, '3xs')};
  max-width: 100%;
  padding: ${({ theme }) => space(theme, 'xs')};
  box-sizing: border-box;
  background: ${({ theme }) => themeColor(theme, 'surface')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};

  img {
    display: block;
    height: 100%;
    width: auto;
    max-width: 100%;
    object-fit: contain;
  }
`

/** The seam of a ticket: a dashed line with a notch bitten out of each side. */
export const Perforation = styled.div`
  position: relative;
  z-index: 1;
  height: 0;
  border-top: ${({ theme }) => line(theme)};

  &::before,
  &::after {
    content: '';
    position: absolute;
    top: calc(-1 * ${({ theme }) => space(theme, 'md')});
    width: calc(2 * ${({ theme }) => space(theme, 'md')});
    aspect-ratio: 1;
    border-radius: 50%;
    background: ${({ theme }) => themeColor(theme, 'surface')};
  }

  &::before {
    inset-inline-start: calc(-1 * ${({ theme }) => space(theme, 'md')});
  }

  &::after {
    inset-inline-end: calc(-1 * ${({ theme }) => space(theme, 'md')});
  }
`

export const CodeRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => space(theme, 'md')};
  width: 100%;
  box-sizing: border-box;
  padding: ${({ theme }) => space(theme, 'sm')};
  padding-inline-start: ${({ theme }) => space(theme, 'lg')};
  border: ${({ theme }) => line(theme, 'border_strong')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
`

export const Code = styled.span`
  min-width: 0;
  overflow-wrap: anywhere;
  letter-spacing: 0.12em;
  ${({ theme }) => themeText(theme, 'h3')}
`

/* 3 · announcement */

export const Photo = styled.div`
  position: relative;
  ${photo('16 / 9')}

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    ${card}
  }
`

export const Tag = styled.span`
  position: absolute;
  inset-inline-start: ${({ theme, $mobile }) => space(theme, $mobile ? 'md' : 'xl')};
  bottom: calc(-1 * ${({ theme }) => space(theme, 'md')});
  max-width: calc(100% - 2 * ${({ theme, $mobile }) => space(theme, $mobile ? 'md' : 'xl')});
  padding: ${({ theme }) => space(theme, 'sm')} ${({ theme }) => space(theme, 'md')};
  overflow-wrap: anywhere;
  background: ${({ theme }) => themeColor(theme, 'inverse_surface')};
  color: ${({ theme }) => themeColor(theme, 'on_inverse')};
  border-radius: ${({ theme }) => themeRadius(theme, 'xs')};
  ${({ theme }) => themeText(theme, 'label')}
`

export const Notice = styled.span`
  display: grid;
  place-items: center;
  flex: none;
  width: ${({ theme }) => themeMedia(theme, '3xs')};
  aspect-ratio: 1;
  border-radius: 50%;
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};
`

export const Rows = styled.ul`
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: ${({ theme }) => line(theme)};
  ${({ theme }) => themeText(theme, 'body_lg')}

  li {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: ${({ theme }) => space(theme, 'md')};
    padding-block: ${({ theme }) => space(theme, 'md')};
    border-bottom: ${({ theme }) => line(theme)};
    overflow-wrap: anywhere;
  }

  li > span:first-child {
    ${({ theme }) => themeText(theme, 'label')}
  }

  li > span:last-child {
    text-align: end;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
  }
`

/** Read by assistive technology only (the live region that announces "Copied"). */
export const Live = styled.span`
  ${srOnlyCss}
`
