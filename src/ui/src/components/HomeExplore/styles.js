import styled, { css } from 'styled-components'
import { pageGutter, themeBorderWidth, themePart, themeRadius, themeSpace, themeText, themeShadow } from '~/utils/themeTokens'
import { themeColor } from '~/utils/themeColors'
import { sectionTitleTextCss } from '~ui/src/styles/SectionHeader'
import { logoPlateCss } from '~ui/src/styles/Logo'

// "Explore by craving": the editorial home. One expressive piece (the headline in the theme's display type); the
// rest is quiet. Sides are the page's gutter; every value is the theme's.
export const ExploreRoot = styled.div`
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  padding-bottom: ${({ theme }) => themeSpace(theme, 'xxxl')};
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
`

// How wide the home's content grows on a big screen: the maqueta's 1280 px, as a measure in `ch` (the theme has no page
// width). TOKEN-GAP: no page max-width token; this fluid recipe stands in for it.
export const HOME_CONTENT_WIDTH = 'min(100%, 150ch)'

export const Wrap = styled.div`
  box-sizing: border-box;
  width: 100%;
  max-width: ${HOME_CONTENT_WIDTH};
  min-width: 0;
  margin-inline: auto;
  padding-inline: ${({ theme }) => pageGutter(theme)}px;
`

/* ---------- the header: headline, order type, address ---------- */
export const HeaderBlock = styled.header`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
  padding-top: ${({ theme }) => themeSpace(theme, 'xl')};

  @media (min-width: 768px) {
    gap: ${({ theme }) => themeSpace(theme, 'xl')};
    padding-top: ${({ theme }) => themeSpace(theme, 'xxxl')};
  }
`

export const Headline = styled.h1`
  margin: 0;
  max-width: 14ch;
  text-wrap: balance;
  overflow-wrap: anywhere;
  letter-spacing: -0.02em;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'display')}
`

export const Context = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'xl')};
  min-width: 0;
`

export const ContextRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  /* the field and "See stores" start and end on the same lines */
  align-items: stretch;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  max-width: 100%;
`

/* The address field: the hero's field piece (home_hero card) inside a frame with the theme's strong border, so it
   reads as a field on the page's plain background. It fills a phone's width and stops at a reading measure. */
export const FieldFrame = styled.div`
  box-sizing: border-box;
  flex: 1 1 20ch;
  min-width: 0;
  max-width: min(100%, 60ch);
  border: ${({ theme }) => themeBorderWidth(theme, 'thin')} solid ${({ theme }) => themeColor(theme, 'border_strong')};
  ${({ theme }) => themePart(theme, 'home_hero', { 'border-radius': 'base.card_radius' })}
`

/* ---------- the mosaic of types ---------- */
export const TypesBlock = styled.section`
  padding-top: ${({ theme }) => themeSpace(theme, 'xl')};
`

export const TypeGrid = styled.ul`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => themeSpace(theme, 'md')};
  margin: 0;
  padding: 0;
  list-style: none;

  @media (min-width: 768px) {
    grid-template-columns: repeat(8, minmax(0, 1fr));
    gap: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'lg')};
  }

  > li {
    display: flex;
    min-width: 0;
  }
`

export const TileFace = styled.span`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  min-width: 0;
  text-align: center;
`

export const TilePicture = styled.span`
  position: relative;
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'h2')}

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`

// A placeholder while the content loads is a box of the size of what it stands for (a line of the text's own height),
// not a word on a line, which leaves the room of a descender
const placeholderCss = css`
  .react-loading-skeleton {
    display: block;
    line-height: inherit;
  }
`

export const TileName = styled.span`
  ${placeholderCss}
  overflow-wrap: anywhere;
  text-wrap: balance;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'label')}
`

export const MoreRow = styled.div`
  ${placeholderCss}
  display: flex;
  margin-top: ${({ theme }) => themeSpace(theme, 'lg')};

  > * {
    flex: 1;
  }

  @media (min-width: 768px) {
    display: none;
  }
`

/* ---------- sections below: reorder, featured stores' dishes ---------- */
export const Block = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding-top: ${({ theme }) => themeSpace(theme, 'xxl')};
  min-width: 0;
`

export const BlockHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'lg')};

  h2 {
    margin: 0;
    text-wrap: balance;
    ${({ theme }) => sectionTitleTextCss(theme, { level: 'h2' })}
  }
`

const surfaceCss = css`
  background: ${({ theme }) => themeColor(theme, 'surface')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  box-shadow: ${({ theme }) => themeShadow(theme, 'sm')};
`

export const ReorderCard = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  ${surfaceCss}

  .reorder-text {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption')}

    b {
      font-weight: inherit;
      color: ${({ theme }) => themeColor(theme, 'text')};
      ${({ theme }) => themeText(theme, 'h4')}
    }
  }
`

export const ReorderError = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'danger_text')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
`

export const Logo = styled.span`
  position: relative;
  display: grid;
  flex: none;
  place-items: center;
  overflow: hidden;
  width: ${({ theme }) => themeSpace(theme, 'xxxl')};
  aspect-ratio: 1;
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'label')}

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    ${({ theme }) => logoPlateCss(theme)}
  }
`

export const StoreCards = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${({ theme }) => themeSpace(theme, 'lg')};

  @media (min-width: 768px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

export const StoreCard = styled.article`
  position: relative;
  min-width: 0;
  overflow: hidden;
  ${surfaceCss}
  ${({ $closed }) => $closed && css`
    opacity: 0.85;
  `}
`

export const StoreCover = styled.div`
  position: relative;
  aspect-ratio: 16 / 7;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')} center / cover no-repeat;
`

export const StoreBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
`

export const StoreHead = styled.div`
  ${placeholderCss}
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;

  .store-text {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption')}
  }

  h3 {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'h4')}
  }
`

export const Dishes = styled.ul`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin: 0;
  padding: 0;
  list-style: none;

  > li {
    display: flex;
    min-width: 0;
  }
`

export const DishFace = styled.span`
  ${placeholderCss}
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  min-width: 0;
  text-align: start;

  .dish-picture {
    position: relative;
    aspect-ratio: 3 / 2;
    overflow: hidden;
    border-radius: ${({ theme }) => themeRadius(theme, 'md')};
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  .dish-name {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'caption')}
  }

  .dish-price {
    color: ${({ theme }) => themeColor(theme, 'text')};
    font-variant-numeric: tabular-nums;
    ${({ theme }) => themeText(theme, 'label')}
  }
`
