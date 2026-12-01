import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { themeBorderStyle, themeBorderWidth, themeMedia, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { FEATURED_COLUMNS } from './dishGrid'
import { COMPACT, STORY_SPLIT, TABLET } from './theme'

// ---- featured dishes: the shop window ----------------------------------------------------------------
// The grid of a width is the one dishGrid.js says: no empty cell for any number of dishes. The widths are the
// design's: a wide screen, a tablet (up to TABLET) and a phone (up to COMPACT).
const RANGE = {
  wide: `min-width: ${TABLET + 1}px`,
  tablet: `min-width: ${COMPACT + 1}px) and (max-width: ${TABLET}px`,
  phone: `max-width: ${COMPACT}px`
}
const WIDTHS = Object.keys(RANGE)
const perWidth = (rules) => WIDTHS.map((width) => `@media (${RANGE[width]}) { ${rules(width)} }`).join('\n')

export const Dishes = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'xxl')} ${({ theme }) => themeSpace(theme, 'xl')};
  ${perWidth((width) => `grid-template-columns: repeat(${FEATURED_COLUMNS[width]}, minmax(0, 1fr));`)}

  @media (max-width: ${COMPACT}px) {
    gap: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'md')};
  }
`

export const Cell = styled.li`
  min-width: 0;
`

// the lead dish: two columns by two rows when the grid has the room (its photo takes the height the rows leave: it
// adds none, the photo is out of the flow), one cell otherwise, and the whole width on a phone
export const LeadCell = styled.li`
  display: flex;
  min-width: 0;

  & > a {
    flex: 1 1 auto;
  }
  ${({ $layouts, theme }) => perWidth((width) => {
    if (width === 'phone') return 'grid-column: 1 / -1;'
    if (!$layouts[width].big) return 'grid-column: auto; grid-row: auto;'
    return `
      grid-column: span 2;
      grid-row: span 2;
      & > a > div:first-child { position: relative; flex: 1 1 0; min-height: ${themeMedia(theme, '5xl')}; aspect-ratio: auto; }
      & > a > div:first-child img { position: absolute; inset: 0; }`
  })}
`

// the card to the menu takes the cells that are left of the last row
export const TileCell = styled.li`
  min-width: 0;
  ${({ $layouts }) => perWidth((width) => `grid-column: span ${$layouts[width].tile};`)}
`

// the way into the whole menu: a card in the primary color
export const MenuTile = styled.a`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  height: 100%;
  /* a way in, not a hero: 200 px (a level of the media boxes) */
  min-height: ${({ theme }) => themeMedia(theme, '4xl')};
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};
  text-decoration: none;

  &:hover {
    background: ${({ theme }) => themeColor(theme, 'primary_pressed')};
  }

  @media (max-width: ${COMPACT}px) {
    min-height: 0;
    padding: ${({ theme }) => themeSpace(theme, 'lg')};
  }
`

export const MenuTileTitle = styled.span`
  ${({ theme }) => themeText(theme, 'h2')}
  @media (max-width: ${COMPACT}px) {
    ${({ theme }) => themeText(theme, 'h3')}
  }
`

export const MenuTileCta = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-top: auto;
  padding-top: ${({ theme }) => themeSpace(theme, 'md')};
  border-top: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'on_primary')};
  ${({ theme }) => themeText(theme, 'label')}
`

// ---- our story ---------------------------------------------------------------------------------------
export const StoryGrid = styled.div`
  display: grid;
  grid-template-columns: ${STORY_SPLIT};
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  align-items: start;

  @media (max-width: ${TABLET}px) {
    grid-template-columns: minmax(0, 1fr);
    gap: ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

export const StoryText = styled.div`
  /* the story fills its column in as many columns of a readable measure as fit (one narrow column left the right of the band empty) */
  column-width: 24em;
  column-gap: ${({ theme }) => themeSpace(theme, 'xxl')};
  text-wrap: pretty;

  p {
    margin: 0;
    & + p { margin-top: ${({ theme }) => themeSpace(theme, 'lg')}; }
    ${({ theme }) => themeText(theme, 'h3')}
  }

  @media (max-width: ${COMPACT}px) {
    p {
      ${({ theme }) => themeText(theme, 'h4', { props: ['size'] })}
    }
  }
`
