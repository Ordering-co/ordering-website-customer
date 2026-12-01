import styled, { css } from 'styled-components'
import { isDarkTheme } from '~/utils/appTheme'
import { themeColor } from '~/utils/themeColors'
import { headingText, pageGutter, themeMedia, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'

export const HomeContainer = styled.div`
  background-color: ${props => themeColor(props.theme, 'background')};
  display: flex;
  flex-direction: column;
`
/* The first block while its design (HomeNearby, HomeExplore) loads: the room of a band, so the page does not jump */
export const LazyFallback = styled.div`
  width: 100%;
  min-height: ${props => themeMedia(props.theme, '4xl')};
`

/* The store's own HTML (site.home_html, or a custom page of the language), kept as it is: its links, images and lists.
   Only the letter and the reading width are normalized to the theme's, over whatever size the HTML carries, so a
   heading or a line written at 36 px does not take over the page. */
export const HomeContentBox = styled.section`
  box-sizing: border-box;
  width: 100%;
  max-inline-size: 150ch;
  margin-inline: auto;
  padding: ${props => themeSpace(props.theme, 'xl')} ${props => pageGutter(props.theme)}px;
  min-width: 0;

  .home-content-title {
    margin: 0 0 ${props => themeSpace(props.theme, 'md')};
    max-inline-size: 72ch;
    ${props => headingText(props.theme, 'h2')}
    color: ${props => themeColor(props.theme, 'text')};
  }

  .home-content-body {
    max-inline-size: 72ch;
    min-width: 0;
    overflow-wrap: anywhere;
    color: ${props => themeColor(props.theme, 'text')};
    ${props => themeText(props.theme, 'body')}
    ${({ theme }) => isDarkTheme(theme) && css`
      box-sizing: border-box;
      background: ${themeColor(theme.light, 'background')};
      color: ${themeColor(theme.light, 'text')};
      border-radius: ${themeRadius(theme, 'md')};
      padding: ${themeSpace(theme, 'lg')};
    `}
  }

  .home-content-body :where(p, span, div, li, td, th, a, b, strong, em, i, u, small, font, blockquote, label) {
    ${props => themeText(props.theme, 'body', { props: ['size', 'line', 'family'], important: true })}
  }
  .home-content-body :where(h1, h2) {
    ${props => themeText(props.theme, 'h2', { important: true })}
  }
  .home-content-body :where(h3) {
    ${props => themeText(props.theme, 'h3', { important: true })}
  }
  .home-content-body :where(h4, h5, h6) {
    ${props => themeText(props.theme, 'h4', { important: true })}
  }
  .home-content-body :where(img, video, iframe, table) {
    max-width: 100%;
    height: auto;
  }
  .home-content-body :where(table) {
    display: block;
    overflow-x: auto;
  }
`
