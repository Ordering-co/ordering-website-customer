import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { themeBorderStyle, themeBorderWidth, themeSpace, themeText, themeTextParts } from '~/utils/themeTokens'
import { Band, capitals, sentence, Hero } from '../Landing/templates/editorial/styles'

// The inner pages of a franchise whose home is "Editorial" (implementation notes…), in that home's look
// (templates/editorial/styles.js). Every value is the theme's; the only numbers here are proportions of the layout.

const phone = `(width < ${MOBILE_WEB_MAX_WIDTH}px)`
const tablet = `(width < ${MOBILE_WEB_MAX_WIDTH * 1.5}px)`
const size = (theme, style, factor) => `calc(${themeTextParts(theme, style)['font-size']} * ${factor})`
// a rule keeps its level (`fixed`): a theme whose Identity says no borders still separates the entries of a list
const rule = (theme, level) => themeBorderWidth(theme, level, { fixed: true })
const thick = (theme) => `${rule(theme, 'thick')} ${themeBorderStyle(theme)} ${themeColor(theme, 'text')}`

// the black band at the top of a page: as tall as its words, unless it has a photo (then the home's height)
export const PageBand = styled(Hero)`
  ${({ $photo }) => ($photo ? '' : 'min-height: 0;')}
  @media ${phone} {
    ${({ $photo }) => ($photo ? '' : 'min-height: 0;')}
  }
`

// ---- figures (Our Story and Franchising) ----------------------------------------

// a block of its own (the figures of Franchising, the three ways of Contact) on the page's column, like every band: the page's
// sides are its padding, the column (`Wrap`) goes inside it
export const Edge = styled(Band)`
  padding-block: ${({ theme }) => themeSpace(theme, 'xxl')};
`

// big numbers in cells between thick rules, as many columns as figures (two on a phone)
export const FigureList = styled.ul`
  display: grid;
  grid-template-columns: repeat(${({ $count }) => $count}, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  margin: 0;
  padding: ${({ theme }) => themeSpace(theme, 'xxs')} 0;
  list-style: none;
  background: ${({ theme }) => themeColor(theme, 'text')};
  li {
    display: grid;
    align-content: start;
    gap: ${({ theme }) => themeSpace(theme, 'xs')};
    padding: ${({ theme }) => themeSpace(theme, 'xl')};
    background: ${({ theme }) => themeColor(theme, 'background')};
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
  b {
    ${({ theme }) => capitals(theme)}
    font-size: ${({ theme }) => size(theme, 'display', 1.8)};
    font-variant-numeric: lining-nums tabular-nums;
  }
  li:nth-child(2) b { color: ${({ theme }) => themeColor(theme, 'primary_text')}; }
  span { max-width: 28ch; }
  @media ${phone} {
    grid-template-columns: ${({ $count }) => ($count > 1 ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)')};
    li { padding: ${({ theme }) => themeSpace(theme, 'lg')}; }
    li:last-child:nth-child(odd) { grid-column: 1 / -1; }
    b { font-size: ${({ theme }) => size(theme, 'display', 1.3)}; }
  }
`

// ---- our story ------------------------------------------------------------------

// "Since 1955": the year as large as the band lets it, in the accent
export const SinceTitle = styled.h1`
  margin: 0;
  max-width: none !important;
  ${({ theme }) => capitals(theme)}
  font-size: clamp(${({ theme }) => size(theme, 'display', 1.8)}, 17vw, ${({ theme }) => size(theme, 'display', 6)});
  line-height: 0.85;
  span { display: block; color: ${({ theme }) => themeColor(theme, 'primary')}; }
`

export const Timeline = styled.ol`
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: ${({ theme }) => thick(theme)};
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 3fr);
    gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'xl')};
    align-items: baseline;
    padding-block: ${({ theme }) => themeSpace(theme, 'xl')};
    border-bottom: ${({ theme }) => rule(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border_strong')};
  }
  b {
    ${({ theme }) => sentence(theme)}
    color: ${({ theme }) => themeColor(theme, 'primary_text')};
    font-size: ${({ theme }) => size(theme, 'display', 1.3)};
  }
  h3 { margin: 0; ${({ theme }) => sentence(theme)} font-size: ${({ theme }) => size(theme, 'display', 0.55)}; }
  p { margin: ${({ theme }) => themeSpace(theme, 'xs')} 0 0; max-width: 56ch; white-space: pre-line; }
  @media ${phone} {
    li { grid-template-columns: minmax(0, 1fr); }
  }
`

// ---- franchising ----------------------------------------------------------------

// the process: numbered columns under a thick rule (two on a tablet, one on a phone)
export const Process = styled.ol`
  display: grid;
  grid-template-columns: repeat(${({ $count }) => Math.min($count, 5)}, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  margin: 0;
  padding: ${({ theme }) => themeSpace(theme, 'lg')} 0 0;
  list-style: none;
  border-top: ${({ theme }) => thick(theme)};
  li { display: grid; align-content: start; gap: ${({ theme }) => themeSpace(theme, 'sm')}; min-width: 0; overflow-wrap: anywhere; }
  b {
    ${({ theme }) => sentence(theme)}
    color: ${({ theme }) => themeColor(theme, 'primary_text')};
    font-size: ${({ theme }) => size(theme, 'display', 1.4)};
  }
  h3 { margin: 0; ${({ theme }) => sentence(theme)} font-size: ${({ theme }) => size(theme, 'display', 0.5)}; }
  p { margin: 0; white-space: pre-line; ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })} }
  @media ${tablet} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @media ${phone} {
    grid-template-columns: minmax(0, 1fr);
  }
`

// "Where we are today": the drawn map beside the words about it
export const Markets = styled.div`
  display: grid;
  grid-template-columns: ${({ $map }) => ($map ? 'minmax(0, 11fr) minmax(0, 9fr)' : 'minmax(0, 1fr)')};
  gap: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.5);
  align-items: center;
  p { margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 0; max-width: 48ch; }
  /* the dots only show where the stores are: there is nothing to pick */
  [data-location-map] .dot[data-store-id] { cursor: default; }
  @media ${tablet} {
    grid-template-columns: minmax(0, 1fr);
    gap: ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

// ---- contact: the three ways ----------------------------------------------------

// the rules between the three ways are the ink of the grid showing through its gap
export const Ways = styled.div`
  display: grid;
  /* as many columns as there are ways (three, fewer when one has nothing to offer) */
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  background: ${({ theme }) => themeColor(theme, 'text')};
  border-bottom: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'text')};
  @media ${tablet} {
    grid-auto-flow: row;
  }
`

export const Way = styled.section`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body_lg')}
  h2 {
    margin: 0;
    ${({ theme }) => sentence(theme)}
    font-size: ${({ theme }) => size(theme, 'display', 0.75)};
  }
  p { margin: 0; max-width: 34ch; }
  /* the link follows the text (pushed to the foot it left a hole in the shorter ways) */
  > :last-child:is(a) { align-self: start; margin-top: ${({ theme }) => themeSpace(theme, 'sm')}; }
`

export const Big = styled.strong`
  ${({ theme }) => capitals(theme)}
  color: ${({ theme }) => themeColor(theme, 'primary_text')};
  font-size: ${({ theme }) => size(theme, 'display', 0.75)};
`

// the chosen store: its name, address, phone (tap to call) and today's hours
export const Found = styled.address`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  padding-top: ${({ theme }) => themeSpace(theme, 'md')};
  border-top: ${({ theme }) => rule(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border_strong')};
  font-style: normal;
  overflow-wrap: anywhere;
  b {
    ${({ theme }) => sentence(theme)}
    font-size: ${({ theme }) => size(theme, 'display', 0.5)};
  }
  span {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }
  [data-call] {
    justify-self: start;
    display: inline-flex;
    align-items: center;
    /* touch-target */ min-block-size: 44px;
    color: ${({ theme }) => themeColor(theme, 'primary_text')};
    ${({ theme }) => themeText(theme, 'label', { props: ['weight'] })}
    font-size: ${({ theme }) => size(theme, 'body_lg', 1.25)};
  }
`

// ---- a band with the page's words beside its form -------------------------------

export const Split = styled.div`
  display: grid;
  grid-template-columns: ${({ $form }) => ($form ? 'minmax(0, 1fr) minmax(0, 1.4fr)' : 'minmax(0, 1fr)')};
  gap: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.5);
  align-items: start;
  @media ${tablet} {
    grid-template-columns: minmax(0, 1fr);
    gap: ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

export const Aside = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  /* alone in its band (no form beside it): the title at the start and what it says in columns beside it, not a short column in a wide band */
  ${({ $alone }) => $alone && css`
    @media not ${tablet} {
      grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
      align-items: start;
      column-gap: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.5);
      dl { grid-template-columns: repeat(auto-fit, minmax(16ch, 1fr)); }
    }
  `}
  /* the title shares the band with a form: a size for its column (between 1024 and 1280 px a word like CONVERSATION must fit it) */
  h2 {
    overflow-wrap: anywhere;
    font-size: clamp(${({ theme }) => size(theme, 'display', 1)}, 3.4vw, ${({ theme }) => size(theme, 'display', 1.7)});
  }
  p { margin: 0; max-width: 34ch; }
  dl { display: grid; gap: ${({ theme }) => themeSpace(theme, 'md')}; margin: 0; }
  dt {
    ${({ theme }) => themeText(theme, 'label', { props: ['size', 'line', 'weight'] })}
  }
  dd { margin: 0; }
  dd span { display: block; }
`

// the custom page's form sections in a framed box: the band around them is the page's
export const FormBox = styled.div`
  box-sizing: border-box;
  border: ${({ theme }) => thick(theme)};
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  > section { padding: 0; }
  > section + section { margin-top: ${({ theme }) => themeSpace(theme, 'xl')}; }
  form { max-inline-size: none; }
`
