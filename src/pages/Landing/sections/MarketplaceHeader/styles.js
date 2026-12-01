import styled from 'styled-components'
import { themeShadowDown, themeSpace, themeText, themePart } from '~/utils/themeTokens'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { themeLogoBoxCss } from '~ui/src/styles/Logo'
// The header spans the viewport and uses the storefront's page gutters.
export const Bar = styled.header`
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding-inline: ${({ theme }) => theme.css.tokens.layout.page_gutter};
  ${({ theme }) => themePart(theme, 'header', { background: 'base.background', color: 'base.color', 'border-bottom': 'base.border_bottom', 'min-height': 'base.height' })}
  ${({ theme }) => themeShadowDown(theme, 'header')}
`

export const Inner = styled.div`
  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  width: 100%;
  min-width: 0;
  @media (width < ${MOBILE_WEB_MAX_WIDTH}px) {
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    padding-block: ${({ theme }) => themeSpace(theme, 'xs')};
  }
`

export const Lead = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  min-width: 0;
  max-width: 100%;
  &:empty {
    display: none;
  }
`

export const Brand = styled.div`
  display: flex;
  align-items: center;
  min-width: 0;

  img {
    ${({ theme }) => themeLogoBoxCss(theme, 'header')}
    max-width: 100%;
  }
`

// The site's own name, where there is no logo: one line, cut with …
export const BrandName = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  ${({ theme }) => themeText(theme, 'h4', { props: ['size', 'weight', 'line', 'family'] })}
`

// The anchors to the page's sections; a phone leaves them out
export const Sections = styled.nav`
  display: flex;
  flex: 1 1 auto;
  min-width: min-content;
  max-width: 100%;
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: ${({ theme }) => themeSpace(theme, 'lg')};
    margin: 0;
    padding: 0;
    list-style: none;
  }
  @media (width < ${MOBILE_WEB_MAX_WIDTH}px) {
    display: none;
  }
`

export const Actions = styled.div`
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-inline-start: auto;
  max-width: 100%;
`

export const Language = styled.div`
  display: flex;
  &:empty {
    display: none;
  }
`

export const LanguageCode = styled.span`
  display: grid;
  min-width: 0;

  > span {
    grid-area: 1 / 1;
  }

  [data-language-code] {
    visibility: hidden;

    &::before {
      content: attr(data-language-code);
    }
  }
`
