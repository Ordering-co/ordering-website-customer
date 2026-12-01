import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { getThemeCss } from '~/utils/themeCss'
import { headingText, themeBorderStyle, themeBorderWidth, themeRadius, themeSize, themeSpace, themeText, pageGutter } from '~/utils/themeTokens'
import { srOnlyCss } from '~ui/src/styles/Rules'
import { focusRingRoomXCss } from '~ui/src/styles/Focus'
import { logoPlateBackdropCss } from '~ui/src/styles/Logo'

// Under the page's header, which publishes its measured height (its theme's is the fallback until it mounts)
const headerOffset = (theme) => `var(--header-height, ${getThemeCss(theme, 'header').base.height})`
const line = (theme) => `${themeBorderWidth(theme, 'thin')} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`

// The width from which the designs have a column of filters beside the results (the store list's)
export { COLUMNS_MIN_WIDTH as WIDE_MIN_WIDTH } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/ListLayout/styles'

export const SrOnly = styled.span`
  ${srOnlyCss}
`

export const Page = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  min-width: 0;
  box-sizing: border-box;
  /* the page sets its side space (tokens.layout.page_gutter) once; its blocks don't add their own */
  padding: ${({ theme }) => pageGutter(theme)}px;
`

/* ---------- the field, fixed under the header, with its chips ---------- */

export const Bar = styled.div`
  position: sticky;
  top: ${({ theme }) => headerOffset(theme)};
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding-block: ${({ theme }) => themeSpace(theme, 'sm')};
  background: ${({ theme }) => themeColor(theme, 'background')};
`

export const Mark = styled.mark`
  background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
  color: ${({ theme }) => themeColor(theme, 'primary_text')};
  font-weight: 700;
  border-radius: ${({ theme }) => themeRadius(theme, 'xs')};
`

export const ChipsRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar { display: none; }
  /* the row scrolls, so it clips: room for the focus ring of the first and last chip */
  ${({ theme }) => focusRingRoomXCss(theme)}
  > * { flex: none; }
`

// A chip that says its value and has its own ✕: two buttons that read as one
export const ChipPair = styled.span`
  display: inline-flex;
  align-items: center;
  flex: none;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
`

export const CountBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding-block: ${({ theme }) => themeSpace(theme, 'xs')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
  b {
    color: ${({ theme }) => themeColor(theme, 'text')};
    font-weight: inherit;
  }
`

export const Tools = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

/* ---------- results ---------- */

export const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-top: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
`

export const SectionHead = styled.div`
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
  h2, h3 {
    margin: 0;
    ${({ theme }) => headingText(theme, 'h3')}
  }
  p {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption')}
  }
`

// A store of a result with its dishes under it (design `classic`)
export const StoreBlock = styled.section`
  display: flex;
  flex-direction: column;
  border-bottom: ${({ theme }) => line(theme)};
  min-width: 0;
`

export const DishStrip = styled.div`
  display: flex;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  overflow-x: auto;
  scrollbar-width: none;
  padding-block: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
  ${({ theme }) => focusRingRoomXCss(theme)}
  &::-webkit-scrollbar { display: none; }
  > * { flex: none; width: min(60%, 22ch); }
`

export const MenuLabel = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
`

// Two columns on a phone, and at most four (a column is a quarter of the row, or 16ch if that is narrower: the dishes are
// to compare, so they are not one huge photo per row)
export const DishGrid = styled.div`
  --dish-gap: ${({ theme }) => themeSpace(theme, 'md')};
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, ${({ $narrow }) => ($narrow ? '16ch' : 'max(16ch, calc((100% - 3 * var(--dish-gap)) / 4))')}), 1fr));
  gap: var(--dish-gap);
`

export const DishBox = styled.article`
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'surface')};
  border: ${({ theme }) => line(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'md', 'product_card')};
  ${({ $soldOut, theme }) => $soldOut && css`opacity: ${theme.css.tokens.opacity.disabled};`}
  .photo {
    display: block;
    aspect-ratio: 4 / 3;
    background: ${({ theme }) => themeColor(theme, 'surface_alt')} center / cover no-repeat;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'xxs')};
    padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'md')};
    min-width: 0;
  }
  h3 {
    margin: 0;
    ${({ theme }) => themeText(theme, 'label')}
    overflow-wrap: anywhere;
  }
  /* the name is the link of the whole card */
  h3 a {
    color: inherit;
    text-decoration: none;
  }
  h3 a::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
  }
  .price {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'body')}
    font-variant-numeric: tabular-nums;
    s {
      color: ${({ theme }) => themeColor(theme, 'text_muted')};
      margin-inline-start: ${({ theme }) => themeSpace(theme, 'xs')};
    }
  }
  .shop {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'sm')};
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption')}
  }
  .logo {
    flex: none;
    width: ${({ theme }) => themeSize(theme, 'xs')};
    height: ${({ theme }) => themeSize(theme, 'xs')};
    border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
    background: ${({ theme }) => themeColor(theme, 'surface_alt')} center / cover no-repeat;
    ${({ theme }) => logoPlateBackdropCss(theme)}
  }
  mark {
    background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
    color: inherit;
    border-radius: ${({ theme }) => themeRadius(theme, 'xs')};
  }
`

// The heart sits over the photo, above the card's link
export const DishHeart = styled.div`
  position: absolute;
  inset-block-start: ${({ theme }) => themeSpace(theme, 'xs')};
  inset-inline-end: ${({ theme }) => themeSpace(theme, 'xs')};
  z-index: 2;
`

// The store named by the term: its card goes first, with its dishes
export const NamedStore = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  border: ${({ theme }) => line(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'md', 'business_card')};
`

export const TypeGrid = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const RecentList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  li {
    position: relative;
    display: flex;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'xs')};
  }
  li > :first-child {
    flex: 1;
    min-width: 0;
  }
`

/* ---------- states ---------- */

export const State = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding-block: ${({ theme }) => themeSpace(theme, 'xxl')};
  text-align: center;
  h1, h2 {
    margin: 0;
    ${({ theme }) => headingText(theme, 'h3')}
    overflow-wrap: anywhere;
  }
  p {
    margin: 0;
    max-width: min(100%, 50ch);
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body')}
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
  }
  h3 {
    margin: ${({ theme }) => themeSpace(theme, 'md')} 0 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'label')}
  }
`

/* ---------- the wide screen: filters, results and, when asked, the map ---------- */

export const Wide = styled.div`
  display: grid;
  grid-template-columns: ${({ $columns }) => $columns};
  align-items: start;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
`

export const MapPane = styled.div`
  position: sticky;
  top: ${({ theme }) => headerOffset(theme)};
  height: calc(100dvh - ${({ theme }) => headerOffset(theme)});
  min-width: 0;
  overflow: hidden;
  border-radius: ${({ theme }) => themeRadius(theme, 'md', 'card')};
  > div {
    height: 100%;
  }
`

// On a phone the map takes the place of the results: tall, under the field
export const MapFull = styled.div`
  position: relative;
  height: 65dvh;
  overflow: hidden;
  border-radius: ${({ theme }) => themeRadius(theme, 'md', 'card')};
  > div {
    height: 100%;
  }
`

// The sections of a sheet or of the column of filters
export const FilterGroup = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'lg')};
  h2, h3 {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'label')}
  }
`

export const PriceRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const SheetActions = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  position: sticky;
  bottom: 0;
  padding-block: ${({ theme }) => themeSpace(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  > :last-child {
    flex: 1;
  }
`

export const AddressBox = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding-block: ${({ theme }) => themeSpace(theme, 'xxl')};
  text-align: center;
  h1 {
    margin: 0;
    ${({ theme }) => headingText(theme, 'h2')}
  }
  p {
    margin: 0;
    max-width: min(100%, 50ch);
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body')}
  }
  .kept {
    color: ${({ theme }) => themeColor(theme, 'text')};
    overflow-wrap: anywhere;
  }
  .actions {
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    width: min(100%, 40ch);
  }
`

// The columns of the wide screen, by what it has: filters and results, filters, results and map, or results and map
export const COLUMNS = {
  filters: 'minmax(0, 1fr) minmax(0, 4fr)',
  filtersMap: 'minmax(0, 1fr) minmax(0, 2fr) minmax(0, 2fr)',
  listMap: 'minmax(0, 1fr) minmax(0, 1fr)'
}
