import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { pageGutter, themePart, themeSpace, themeText } from '~/utils/themeTokens'
import { cardBoxCss } from '~ui/src/styles/Card'
import { contentColumn } from '../shared/styles'

// What the home of a franchise paints (the brand hero with its store finder, the strip of locations, the brand story
// and the "my store" hero). The layout is fluid: the columns wrap by the width of their content (`min(100%, Nch)`),
// so there is no breakpoint of its own and a phone and a desktop share one rule.

/* ---------- hero ---------- */

export const HeroRoot = styled.section`
  box-sizing: border-box;
  background: ${({ theme, $tone }) => themeColor(theme, $tone === 'alt' ? 'surface_alt' : 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body')}
  /* the section after it brings its own space above: the hero's below is a smaller one */
  padding: ${({ theme }) => themeSpace(theme, 'xxl')} ${({ theme }) => pageGutter(theme)}px ${({ theme }) => themeSpace(theme, 'xl')};
`

// The copy and the finder in one column, the cover in another: two columns when both fit, one (the cover under the
// finder) when they do not. Without a cover the copy has the width.
export const HeroGrid = styled.div`
  ${({ theme }) => contentColumn(theme)}
  display: grid;
  grid-template-columns: ${({ $solo }) => ($solo ? 'minmax(0, 1fr)' : 'repeat(auto-fit, minmax(min(100%, 40ch), 1fr))')};
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xxl')};
`

export const HeroCopy = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
`

export const HeroTitle = styled.h1`
  margin: 0;
  text-wrap: balance;
  overflow-wrap: anywhere;
  ${({ theme }) => themeText(theme, 'display')}
`

export const HeroLine = styled.p`
  margin: 0;
  max-width: 40ch;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  text-wrap: pretty;
  ${({ theme }) => themeText(theme, 'h4', { props: ['size', 'line', 'family'] })}
`

export const HeroMediaSlot = styled.div`
  min-width: 0;
`

/* ---------- the store finder ---------- */

// The box of the finder: the theme's content container, the one thing to do on the page
export const FinderBox = styled.div`
  box-sizing: border-box;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  width: 100%;
  min-width: 0;
  ${({ theme }) => cardBoxCss(theme, 'card', { padding: true })}
`

export const FinderTitle = styled.h2`
  margin: 0;
  overflow-wrap: anywhere;
  ${({ theme }) => themeText(theme, 'h3')}
`

export const FinderForm = styled.form`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: 0;
`

// the field takes what the button leaves
export const FinderRow = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const FinderField = styled.div`
  min-width: 0;
`

export const FinderActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
`

/* ---------- the strip of locations ---------- */

export const StripRoot = styled.section`
  box-sizing: border-box;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body')}
  padding: ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => pageGutter(theme)}px;
`

export const StripInner = styled.div`
  ${({ theme }) => contentColumn(theme)}
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'xl')};
`

export const StripText = styled.p`
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
`

export const StripCount = styled.b`
  ${({ theme }) => themeText(theme, 'label', { props: ['weight'] })}
`

export const StripPlaces = styled.span`
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  overflow-wrap: anywhere;
`

/* ---------- the brand's story ---------- */

export const StoryText = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  max-width: 70ch;
  ${({ theme }) => themeText(theme, 'body_lg')}

  p {
    margin: 0;
    text-wrap: pretty;
  }
`

/* ---------- the "my store" hero ---------- */

export const MyStoreCopy = styled.div`
  ${({ theme }) => contentColumn(theme)}
  display: grid;
  justify-items: start;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
`

export const Notice = styled.p`
  margin: 0;
  max-width: 60ch;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body_lg')}
`

// the answer of "Use my location": the copy's grid centres its items on their own content, so without the full width the
// cards would be squeezed into one narrow column instead of filling the page's column as the locations' do
// (the nearest store of the hero, when there is one, and the cards of the others under it)
export const NearestBox = styled.div`
  width: 100%;
  min-width: 0;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  /* nothing in it (before a position is asked for): no box, so its gap in the copy's column is not an empty space */
  &:empty { display: none; }
`

export const Buttons = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
`

// the remembered store: one card as wide as a store card of the locations
export const YourStore = styled.div`
  box-sizing: border-box;
  width: min(100%, 60ch);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  ${({ theme }) => cardBoxCss(theme, 'business_card', { padding: true })}
  ${({ theme }) => themePart(theme, 'business_card', { text: 'base.meta', color: 'base.meta_color' })}
`
