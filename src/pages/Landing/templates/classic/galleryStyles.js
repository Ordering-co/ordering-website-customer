import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { cardBoxCss } from '~ui/src/styles/Card'
import { AVERAGE_SHARE, COMPACT, LONE_PHOTO_WIDTH, REVIEWS_SPLIT, TABLET, TILE_RATIO, WIDE_RATIO } from './theme'

// ---- the photos: a mosaic with no holes (mosaic.js) ------------------------------------------------
export const Mosaic = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(${({ $cols }) => $cols}, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  ${({ $lone }) => $lone && `max-width: ${LONE_PHOTO_WIDTH};`}

  @media (max-width: ${COMPACT}px) {
    grid-template-columns: repeat(${({ $phoneCols }) => $phoneCols}, minmax(0, 1fr));
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
  }
`

const lead = css`
  grid-column: span 2;
  grid-row: span 2;
  aspect-ratio: auto;
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
`

export const Tile = styled.li`
  position: relative;
  min-width: 0;
  aspect-ratio: ${({ $lone }) => ($lone ? WIDE_RATIO : TILE_RATIO)};
  overflow: hidden;
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface')};

  img {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  ${({ $lead }) => $lead && lead}

  /* a phone: the photo across the width opens the grid, the others keep their place */
  @media (max-width: ${COMPACT}px) {
    grid-column: ${({ $first, $phoneLead }) => ($first && $phoneLead ? '1 / -1' : 'auto')};
    grid-row: auto;
    aspect-ratio: ${({ $first, $phoneLead }) => ($first && $phoneLead ? WIDE_RATIO : TILE_RATIO)};
    border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  }
`

// ---- reviews -----------------------------------------------------------------------------------------
export const ReviewsGrid = styled.div`
  display: grid;
  grid-template-columns: ${REVIEWS_SPLIT};
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  align-items: start;

  @media (max-width: ${TABLET}px) {
    grid-template-columns: minmax(0, 1fr);
    gap: ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

export const Average = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'xl')} 0 0;
  font-variant-numeric: tabular-nums;
  ${({ theme }) => themeText(theme, 'display')}
  font-size: calc(var(--classic-title) * ${AVERAGE_SHARE});
`

export const Count = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'sm')} 0 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body_lg')}
`

export const Stars = styled.div`
  margin-top: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const Quotes = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'xxl')};

  @media (max-width: ${COMPACT}px) {
    grid-template-columns: minmax(0, 1fr);
    gap: ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

export const Quote = styled.li`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  ${({ theme }) => cardBoxCss(theme, 'card', { padding: true })}
`

export const QuoteText = styled.blockquote`
  margin: 0;
  overflow-wrap: anywhere;
  text-wrap: pretty;
  ${({ theme }) => themeText(theme, 'h4', { props: ['size', 'line'] })}
`

export const QuoteBy = styled.p`
  margin: auto 0 0;
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'label')}

  b {
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
`
