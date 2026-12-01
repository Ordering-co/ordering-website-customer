import styled, { css } from 'styled-components'
import { themeColor, primaryText } from '~/utils/themeColors'
import {
  themeBorderStyle,
  themeBorderWidth,
  themeIconSize,
  themeOpacity,
  themeRadius,
  themeSize,
  themeSpace,
  themeText
} from '~/utils/themeTokens'
import { getThemeCss } from '~/utils/themeCss'
import { srOnlyCss } from '~ui/src/styles/Rules'
import { logoPlateBackdropCss } from '~ui/src/styles/Logo'
import { ACCOUNT_PAGE, pageContainerRules, pageTitleRules } from '~ui/src/styles/Page'

/* What the two designs of the favorites page share : the page, its sections, the stores as rows, the dishes
   as a grid, the orders as rows and the "Removed · Undo" strip. Every value is the store's theme. */

const text = (theme, style, extra) => themeText(theme, style, { props: ['size', 'line', 'weight', 'family'], ...extra })
const line = (theme) => `${themeBorderWidth(theme, 'thin')} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`

export const Page = styled.div`
  /* the empty page fills the screen under the header (its measured height) and the profile shell above it */
  min-height: calc(100dvh - var(--header-height, ${({ theme }) => getThemeCss(theme, 'header').base.height}) - 4 * ${({ theme }) => themeSize(theme, 'xl')});
  /* the box of the account pages */
  ${({ theme }) => pageContainerRules(theme, ACCOUNT_PAGE)}
`

export const Title = styled.h1`
  ${({ theme }) => pageTitleRules(theme)}
`

export const SrOnly = styled.span`
  ${srOnlyCss}
`

/* ---- one section: its heading with its count, then its list ---- */
export const Section = styled.section`
  min-width: 0;
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xl')};
  scroll-margin-top: ${({ theme }) => themeSpace(theme, 'md')};
`

/* the list under the tabs: room between the bar and the first row (the sections of the other design have their heading) */
export const Panel = styled(Section)`
  margin-block-start: ${({ theme }) => themeSpace(theme, 'md')};
`

export const SectionHead = styled.div`
  display: flex;
  align-items: baseline;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'sm')};
  h2 {
    margin: 0;
    ${({ theme }) => text(theme, 'h4')}
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
`

export const Count = styled.span`
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => text(theme, 'body')}
  font-variant-numeric: tabular-nums;
`

export const More = styled.div`
  display: flex;
  justify-content: center;
  margin-top: ${({ theme }) => themeSpace(theme, 'md')};
`

/* ---- the line over the stores that asks for an address ---- */
export const Notice = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'sm')};
  padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => text(theme, 'body')}
`

/* ---- the lists ---- */
export const List = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
`

export const Item = styled.li`
  position: relative;
  min-width: 0;
  ${({ $cell, theme }) => !$cell && css`border-bottom: ${line(theme)};`}
`

/* what the customer took off stays, dimmed and out of reach, until the page is left: the strip over it is not dimmed */
export const Dimmed = styled.div`
  ${({ $gone, theme }) => $gone && css`opacity: ${themeOpacity(theme, 'disabled')};`}
`

export const UndoStrip = styled.div`
  position: absolute;
  inset-inline: 0;
  inset-block: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  > div {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
    padding: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
    border: ${({ theme }) => line(theme)};
    border-radius: ${({ theme }) => themeRadius(theme, 'md')};
    background: ${({ theme }) => themeColor(theme, 'background')};
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => text(theme, 'body', { weight: 600 })}
  }
`

/* ---- dishes: a grid with the photo, the name, the store and the price ---- */
export const Grid = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  grid-template-columns: repeat(2, minmax(0, 1fr));
  @media (min-width: 900px) {
    grid-template-columns: repeat(auto-fill, minmax(calc(4 * ${({ theme }) => themeSize(theme, 'xl')}), 1fr));
  }
`

export const DishCard = styled.article`
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  border: ${({ theme }) => line(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'md', 'product_card')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
`

export const DishPhoto = styled.div`
  position: relative;
  aspect-ratio: 4 / 3;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')} center / cover no-repeat;
  ${({ $image }) => $image && css`background-image: url("${$image}");`}
`

export const DishBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  h3 {
    margin: 0;
    overflow-wrap: anywhere;
    ${({ theme }) => text(theme, 'body', { weight: 600 })}
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
`

export const DishStore = styled.p`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  margin: 0;
  min-width: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => text(theme, 'caption')}
  span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
`

export const StoreLogo = styled.span`
  flex: none;
  display: block;
  width: ${({ theme }) => themeSize(theme, 'sm')};
  height: ${({ theme }) => themeSize(theme, 'sm')};
  border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')} center / cover no-repeat;
  ${({ $image }) => $image && css`background-image: url("${$image}");`}
  /* the store's logo without the file for this surface (entityLogo), on its plate */
  ${({ theme }) => logoPlateBackdropCss(theme)}
`

export const Price = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => text(theme, 'body', { weight: 700 })}
  font-variant-numeric: tabular-nums;
`

export const Unavailable = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => text(theme, 'caption')}
`

/* the heart that takes a dish or an order off the favorites: a control of its own over the card's link */
export const HeartSlot = styled.span`
  ${({ $inline, theme }) => $inline
    ? 'display: inline-flex;'
    : css`
      position: absolute;
      z-index: 1;
      inset-block-start: ${themeSpace(theme, 'xs')};
      inset-inline-end: ${themeSpace(theme, 'xs')};
    `}
`

/* ---- an order to repeat ---- */
export const OrderRow = styled.article`
  position: relative;
  display: grid;
  grid-template-columns: ${({ theme }) => themeSize(theme, 'xl')} minmax(0, 1fr) auto;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding-block: ${({ theme }) => themeSpace(theme, 'md')};
  @media (width < 600px) {
    grid-template-columns: ${({ theme }) => themeSize(theme, 'xl')} minmax(0, 1fr);
  }
`

export const OrderMid = styled.div`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  h3 {
    margin: 0;
    overflow-wrap: anywhere;
    ${({ theme }) => text(theme, 'body', { weight: 600 })}
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
  p {
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => text(theme, 'caption')}
  }
  .status {
    color: ${({ theme }) => primaryText(theme)};
    font-weight: 600;
  }
`

export const OrderTotal = styled.span`
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => text(theme, 'body', { weight: 700 })}
  font-variant-numeric: tabular-nums;
`

/* the buttons of an order: on a computer they are the row's own, on a phone they take the line under the total */
export const OrderButtons = styled.div`
  display: contents;
  @media (width < 600px) {
    display: flex;
    flex-wrap: wrap;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
  }
`

export const OrderActions = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  /* a phone: the total and the heart share the first line, the buttons have the one below (the heart is never alone) */
  @media (width < 600px) {
    grid-column: 2;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: 'total heart' 'buttons buttons';
    justify-content: stretch;
    > ${OrderTotal} { grid-area: total; }
    > ${OrderButtons} { grid-area: buttons; }
    > ${HeartSlot} { grid-area: heart; }
  }
`

export const Logo = styled.span`
  display: block;
  width: ${({ theme }) => themeSize(theme, 'xl')};
  height: ${({ theme }) => themeSize(theme, 'xl')};
  border: ${({ theme }) => line(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'md', 'business_card')};
  background: ${({ theme }) => themeColor(theme, 'surface')} center / cover no-repeat;
  ${({ $image }) => $image && css`background-image: url("${$image}");`}
  ${({ theme }) => logoPlateBackdropCss(theme)}
`

/* an order whose store has no logo: its initials, as the store rows have */
export const OrderInitials = styled(Logo)`
  display: grid;
  place-items: center;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => text(theme, 'label')}
`

/* ---- the sheet that asks which store a dish of several stores is opened in ---- */
export const StoreChoice = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  small {
    margin-inline-start: auto;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => text(theme, 'caption')}
  }
`

/* ---- skeletons ---- */
export const SkeletonRow = styled.div`
  display: grid;
  grid-template-columns: ${({ theme }) => themeSize(theme, 'xl')} minmax(0, 1fr) 12ch;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding-block: ${({ theme }) => themeSpace(theme, 'md')};
`

/* ---- the state of the page without session ---- */
export const SignInState = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding-block: ${({ theme }) => themeSpace(theme, 'xxl')};
  h2 {
    margin: 0;
    ${({ theme }) => text(theme, 'h4')}
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
  p {
    margin: 0;
    max-width: 40ch;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => text(theme, 'body')}
  }
  svg {
    width: ${({ theme }) => themeIconSize(theme, 'lg')};
    height: ${({ theme }) => themeIconSize(theme, 'lg')};
    color: ${({ theme }) => primaryText(theme)};
  }
`
