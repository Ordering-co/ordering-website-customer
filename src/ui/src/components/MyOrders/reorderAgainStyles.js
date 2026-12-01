import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import {
  headingText,
  themeBorderStyle,
  themeBorderWidth,
  themeIconSize,
  themeMedia,
  themeRadius,
  themeSpace,
  themeText
} from '~/utils/themeTokens'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'

/* "Order again": the dishes the customer orders, as a row that scrolls sideways (a phone swipes it, a wide screen has
   two arrows) or, with `view='grid'`, as the whole list. Every value is the theme's. */

const phone = `@media (width < ${MOBILE_WEB_MAX_WIDTH}px)`

export const Section = styled.section`
  min-width: 0;
`

export const Head = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')};

  h2, h3 {
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
    ${({ theme }) => headingText(theme, 'h3')}
  }

  .end {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    margin-inline-start: auto;
  }

  /* the arrows are for a pointer: a phone swipes the row */
  .arrows {
    display: flex;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    ${phone} {
      display: none;
    }
  }
`

export const Row = styled.ul`
  list-style: none;
  margin: 0;
  padding: ${({ theme }) => themeSpace(theme, 'xs')} 0 ${({ theme }) => themeSpace(theme, 'sm')};
  display: flex;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  overflow-x: auto;
  scroll-snap-type: x proximity;
  scrollbar-width: none;
  overscroll-behavior-x: contain;

  &::-webkit-scrollbar {
    display: none;
  }

  > li {
    flex: 0 0 ${({ theme }) => themeMedia(theme, 'xl')};
    scroll-snap-align: start;
  }
`

export const Grid = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  grid-template-columns: repeat(auto-fill, minmax(${({ theme }) => themeMedia(theme, 'xl')}, 1fr));
`

export const Dish = styled.li`
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'surface')};
  border: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};

  .picture {
    aspect-ratio: 4 / 3;
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};
    display: grid;
    place-items: center;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    svg {
      width: ${({ theme }) => themeIconSize(theme, 'lg')};
      height: ${({ theme }) => themeIconSize(theme, 'lg')};
    }
  }

  .body {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'xxs')};
    min-width: 0;
    padding: ${({ theme }) => themeSpace(theme, 'md')};
  }

  .name, .store {
    margin: 0;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
  .name {
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight'], weight: 600 })}
  }
  .store {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  }

  .foot {
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    margin-top: auto;
    padding-top: ${({ theme }) => themeSpace(theme, 'sm')};
  }
  .price {
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight'], weight: 700 })}
  }
`
