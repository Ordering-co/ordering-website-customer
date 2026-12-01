import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { themeMedia, themePart, themeRadius, themeSize, themeSpace, themeText } from '~/utils/themeTokens'
import { dividerLineCss } from '~ui/src/styles/Divider'
import { cardBoxCss } from '~ui/src/styles/Card'
import { logoPlateBackdropCss } from '~ui/src/styles/Logo'

// The layer fills the screen: the bar on top, what scrolls in the middle, the action at the bottom (over the keyboard)
export const Screen = styled.form`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text')};
`

// The same reading column on a phone and a desktop (the home's content measure)
const column = `
  box-sizing: border-box;
  width: 100%;
  max-inline-size: 72ch;
  margin-inline: auto;
`

export const Top = styled.div`
  flex: none;
  ${({ theme }) => dividerLineCss(theme, 'item')}
  > div {
    ${column}
    display: flex;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => theme.css.tokens.layout.page_gutter};
  }
`

export const FieldBox = styled.div`
  flex: 1;
  min-width: 0;
`

export const Body = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  > div {
    ${column}
    padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => theme.css.tokens.layout.page_gutter} ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

// The main action at the thumb's height: over the keyboard while it is up (useKeyboardOpen's inset)
export const Bar = styled.div`
  flex: none;
  padding-bottom: var(--keyboard-inset, 0px);
  ${({ theme }) => dividerLineCss(theme, 'item', { edge: 'top' })}
  > div {
    ${column}
    padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => theme.css.tokens.layout.page_gutter} max(${({ theme }) => themeSpace(theme, 'sm')}, env(safe-area-inset-bottom));
  }
`

export const GroupHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding: ${({ theme }) => themeSpace(theme, 'md')} 0 ${({ theme }) => themeSpace(theme, 'xs')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'label')}
  h3 {
    margin: 0;
    font: inherit;
  }
`

export const List = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
`

export const Item = styled.li`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
`

// The row's button takes what is left of the line and never more (a long excerpt wraps instead of widening the screen)
export const RowSlot = styled.div`
  flex: 1;
  min-width: 0;
`

// A row's content, inside a ghost base Button: what it is (thumbnail or icon), its name with the typed part marked and
// a line under it
export const Row = styled.span`
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'xs')} 0;
  text-align: start;
  ${({ theme }) => themeText(theme, 'body')}
  .lead {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: ${({ theme }) => themeSize(theme, 'md')};
    height: ${({ theme }) => themeSize(theme, 'md')};
    border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
    background: ${({ theme }) => themeColor(theme, 'surface_alt')} center / cover no-repeat;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    /* a store's logo without the file for this surface (SearchRow): on its plate */
    ${({ theme }) => logoPlateBackdropCss(theme)}
  }
  .text {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .text small {
    display: block;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption')}
  }
  mark {
    background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
    /* the theme's text on its subtle fill: 4.5:1 in every theme (contrast-guard), and bold so it reads on a dark page
       where the fill is close to the background */
    color: ${({ theme }) => themeColor(theme, 'primary_text')};
    font-weight: 700;
    border-radius: ${({ theme }) => themeRadius(theme, 'xs')};
  }
`

export const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding-top: ${({ theme }) => themeSpace(theme, 'xs')};
`

export const Hint = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'md')} 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body')}
`

// A state that stops the list (nothing matches, failed): what happened and what to do, in place
export const State = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding: ${({ theme }) => themeSpace(theme, 'xl')} 0;
  text-align: center;
  h2 {
    margin: 0;
    ${({ theme }) => themeText(theme, 'h4')}
    overflow-wrap: anywhere;
  }
  p {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body')}
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    padding-top: ${({ theme }) => themeSpace(theme, 'sm')};
  }
`

export const TriggerBox = styled.div`
  min-width: 0;
  width: 100%;
`

// The dropdown's panel: scrolls inside what the screen leaves under the field (the popover's own maximum)
export const Panel = styled.div`
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'sm')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  [role='group'] > ${GroupHead} {
    padding-top: ${({ theme }) => themeSpace(theme, 'sm')};
  }
`

// A row of the dropdown (an option of the listbox): the arrows' choice and the pointer's share the menu's hover
export const Option = styled.div`
  padding: 0 ${({ theme }) => themeSpace(theme, 'sm')};
  border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
  cursor: pointer;
  &[aria-selected='true'],
  &:hover {
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};
    ${({ theme }) => themePart(theme, 'menu', { background: 'base.item_hover' })}
  }
  &[data-kind='clear'] {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'label')}
    padding-block: ${({ theme }) => themeSpace(theme, 'sm')};
  }
`

/* ---------- the products of a store searched inside the screen ---------- */

// «N products for “term”» above the results, and a title of a group with its count
export const ResultsTitle = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'md')} 0 ${({ theme }) => themeSpace(theme, 'xs')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'label')}
`

// A long list is painted by pieces as it scrolls: a card out of view costs no layout (hundreds of products stay smooth)
const lazyBox = css`
  content-visibility: auto;
  contain-intrinsic-size: auto ${({ theme }) => themeMedia(theme, 'xl')};
`

export const ProductList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const ProductGrid = styled(ProductList)`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
`

// A product: its card is one button (photo, name, price) and its «+» another
export const ProductCard = styled.li`
  ${lazyBox}
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding: ${({ theme }) => themeSpace(theme, 'sm')};
  ${({ theme }) => cardBoxCss(theme)}
  .open {
    flex: 1;
    min-width: 0;
  }
  .body {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
    padding: ${({ theme }) => themeSpace(theme, 'xs')} 0;
    text-align: start;
  }
  .photo {
    flex: none;
    width: ${({ theme }) => themeMedia(theme, 'xl')};
    aspect-ratio: 1;
    border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
    background: ${({ theme }) => themeColor(theme, 'surface_alt')} center / cover no-repeat;
    display: flex;
    align-items: center;
    justify-content: center;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
  }
  .text {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'xs')};
    overflow-wrap: anywhere;
    ${({ theme }) => themeText(theme, 'body')}
  }
  .text small {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption')}
  }
  .price {
    ${({ theme }) => themeText(theme, 'label')}
  }
  mark {
    background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
    color: ${({ theme }) => themeColor(theme, 'primary_text')};
    font-weight: 700;
    border-radius: ${({ theme }) => themeRadius(theme, 'xs')};
  }
  /* in the groups' grid: the photo on top, the name under it, the price and the «+» in the last line */
  &[data-tile] {
    flex-direction: column;
    align-items: stretch;
    padding: 0;
    overflow: hidden;
    gap: 0;
    .body {
      flex-direction: column;
      align-items: stretch;
      gap: 0;
      padding: 0;
    }
    .photo {
      width: 100%;
      border-radius: 0;
      aspect-ratio: 4 / 3;
    }
    .text {
      padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')} 0;
    }
    .foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
    }
  }
`

// The bar over the keyboard's place with the store's cart (the units and the total), once something was added
export const CartBar = styled.div`
  flex: none;
  padding-bottom: var(--keyboard-inset, 0px);
  ${({ theme }) => dividerLineCss(theme, 'item', { edge: 'top' })}
  > div {
    ${column}
    padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => theme.css.tokens.layout.page_gutter} max(${({ theme }) => themeSpace(theme, 'sm')}, env(safe-area-inset-bottom));
  }
  .label {
    flex: 1;
    display: flex;
    justify-content: space-between;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
  }
`
