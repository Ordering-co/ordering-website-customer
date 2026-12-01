import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { themeBorderStyle, themeBorderWidth, themeSpace, themeText, themeTextParts } from '~/utils/themeTokens'
import { sentence, Tray, TrayPhoto } from '../Landing/templates/editorial/styles'

// `/catering` of a franchise whose home is "Editorial" , in that home's look (templates/editorial/styles.js).
// Every value is the theme's; the only numbers here are proportions of the layout.

const phone = `(width < ${MOBILE_WEB_MAX_WIDTH}px)`
const tablet = `(width < ${MOBILE_WEB_MAX_WIDTH * 1.5}px)`
const size = (theme, style, factor) => `calc(${themeTextParts(theme, style)['font-size']} * ${factor})`
const thick = (theme) => `${themeBorderWidth(theme, 'thick')} ${themeBorderStyle(theme)} ${themeColor(theme, 'text')}`

export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`

export const Crumbs = styled.nav`
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  ol { display: flex; flex-wrap: wrap; margin: 0; padding: 0; list-style: none; }
  li + li::before { content: '/' / ''; margin-inline: ${({ theme }) => themeSpace(theme, 'xs')}; }
  a, a:visited { color: inherit; text-decoration: underline; }
`

// "1 · Pick your store": numbered columns between two thick rules
export const Steps = styled.ol`
  display: grid;
  grid-template-columns: repeat(${({ $count }) => $count}, minmax(0, 1fr));
  margin: 0;
  padding: 0;
  list-style: none;
  border-block: ${({ theme }) => thick(theme)};
  li {
    display: grid;
    align-content: start;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    padding: ${({ theme }) => themeSpace(theme, 'xl')};
  }
  li:first-child { padding-inline-start: 0; }
  li + li { border-inline-start: ${({ theme }) => thick(theme)}; }
  b {
    ${({ theme }) => sentence(theme)}
    color: ${({ theme }) => themeColor(theme, 'primary_text')};
    font-size: ${({ theme }) => size(theme, 'display', 1.4)};
  }
  h2 {
    margin: 0;
    ${({ theme }) => sentence(theme)}
    font-size: ${({ theme }) => size(theme, 'display', 0.55)};
  }
  p { margin: 0; max-width: 30ch; }
  @media ${phone} {
    grid-template-columns: minmax(0, 1fr);
    li { padding-inline: 0; }
    li + li { border-inline-start: 0; border-top: ${({ theme }) => thick(theme)}; }
  }
`

// the store whose menu and prices the trays are
export const Picker = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xl')};
  label { ${({ theme }) => themeText(theme, 'label')} }
  p { margin: 0; flex-basis: 100%; }
  [role='alert'] { color: ${({ theme }) => themeColor(theme, 'danger_text')}; }
  @media ${phone} {
    flex-direction: column;
    align-items: stretch;
  }
`

// the rules between the cards are each card's own ring, as wide as the gap (neighbors' rings overlap into one line):
// a short last row leaves the page's ground, not a block of ink
export const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  padding: ${({ theme }) => themeSpace(theme, 'xxs')};
  @media ${tablet} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @media ${phone} {
    grid-template-columns: minmax(0, 1fr);
  }
`

export const Card = styled(Tray)`
  box-shadow: 0 0 0 ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeColor(theme, 'text')};
  min-height: 0;
  justify-content: start;
  ${TrayPhoto} {
    flex: none;
    min-height: 0;
    aspect-ratio: 4 / 3;
  }
  h3 { overflow-wrap: anywhere; }
`

export const CardText = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: ${({ $accent }) => ($accent ? 'end' : 'start')};
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  p { margin: 0; ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })} }
`

export const CardFoot = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-top: auto;
  padding-top: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const Note = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'md')} 0 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
`
