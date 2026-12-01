import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { themeIconSize, themeMedia, themeRadius, themeSize, themeSpace, themeText } from '~/utils/themeTokens'
import { linkTheme } from '~ui/src/styles/Link'

// The photo's shape per variant; the box exists with or without a photo
const RATIO = { normal: '1', large: '4 / 3', row: '1' }

const row = ({ $variant }) => $variant === 'row'

// One link around the whole card: no look of its own (it is a card, not a text link), a column; the row is a line
export const DishLink = styled.a`
  box-sizing: border-box;
  display: flex;
  flex-direction: ${(props) => (row(props) ? 'row' : 'column')};
  align-items: ${(props) => (row(props) ? 'center' : 'stretch')};
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  color: inherit;
  text-decoration: none;
  /* the name takes the theme's link underline on hover, as a link of the page does */
  &:hover h3 {
    text-decoration: ${({ theme }) => (linkTheme(theme).underline === 'none' ? 'none' : 'underline')};
  }
`

export const Photo = styled.div`
  box-sizing: border-box;
  flex: none;
  min-width: 0;
  overflow: hidden;
  aspect-ratio: ${({ $variant }) => RATIO[$variant]};
  width: ${(props) => (row(props) ? themeMedia(props.theme, 'sm') : '100%')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border-radius: ${({ theme, $variant }) => themeRadius(theme, $variant === 'large' ? 'lg' : 'md')};

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`

// What a dish with no photo shows in its box: the same one everywhere (the surface's own tone, a fixed shape) with its first letter
export const Initial = styled.span`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'display', { props: ['family', 'weight'] })}
  text-transform: uppercase;
`

export const Body = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  min-width: 0;
  flex: ${(props) => (row(props) ? '1 1 auto' : '0 1 auto')};
`

export const Name = styled.h3`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text')};
  overflow-wrap: anywhere;
  ${({ theme, $variant }) => themeText(theme, $variant === 'large' ? 'h3' : 'label')}
`

export const Price = styled.span`
  color: ${({ theme }) => themeColor(theme, 'text')};
  font-variant-numeric: tabular-nums;
  ${({ theme }) => themeText(theme, 'body')}
`

// two lines, then an ellipsis: the dishes of a row stay the height of their photo
export const Description = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: ${({ $variant }) => ($variant === 'large' ? 3 : 2)};
  overflow: hidden;
  ${({ theme }) => themeText(theme, 'caption')}
`

// The photo of a row and its "+" over its corner
export const Thumb = styled.div`
  position: relative;
  flex: none;
`

// The "+" of a row: a mark that the dish can be ordered, in the primary color, the theme's small control size.
// The whole row is the target (the link), so the mark is not one.
export const Add = styled.span`
  position: absolute;
  inset-block-end: ${({ theme }) => themeSpace(theme, 'xs')};
  inset-inline-end: ${({ theme }) => themeSpace(theme, 'xs')};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: ${({ theme }) => themeSize(theme, 'sm')};
  height: ${({ theme }) => themeSize(theme, 'sm')};
  font-size: ${({ theme }) => themeIconSize(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};
  border-radius: ${({ theme }) => themeRadius(theme, 'full')};
`
