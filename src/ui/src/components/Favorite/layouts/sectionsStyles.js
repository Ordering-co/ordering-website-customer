import styled from 'styled-components'
import { themeColor, primaryText } from '~/utils/themeColors'
import { themeBorderStyle, themeBorderWidth, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'

const text = (theme, style, extra) => themeText(theme, style, { props: ['size', 'line', 'weight', 'family'], ...extra })

// The page of sections: with an index beside it on a wide screen
export const Body = styled.div`
  min-width: 0;
  ${({ $wide, theme }) => $wide && `
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 4fr);
    gap: ${themeSpace(theme, 'xxxl')};
    align-items: start;
  `}
`

const linkRules = ({ theme }) => `
  a {
    display: flex;
    align-items: center;
    gap: ${themeSpace(theme, 'sm')};
    /* touch-target */
    min-height: 44px;
    color: ${themeColor(theme, 'text_muted')};
    text-decoration: none;
  }
  a:hover { color: ${themeColor(theme, 'text')}; }
`

// The index of the sections of a wide screen: it stays in view while the page scrolls
export const Index = styled.nav`
  position: sticky;
  top: ${({ theme }) => themeSpace(theme, 'md')};
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  }
  ${linkRules}
  a {
    padding: 0 ${({ theme }) => themeSpace(theme, 'md')};
    border-radius: ${({ theme }) => themeRadius(theme, 'md')};
    ${({ theme }) => text(theme, 'body', { weight: 500 })}
  }
  a:hover { background: ${({ theme }) => themeColor(theme, 'surface_alt')}; }
`

// The links of a phone: one row that scrolls sideways
export const Anchors = styled.nav`
  margin-bottom: ${({ theme }) => themeSpace(theme, 'md')};
  overflow-x: auto;
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
  }
  ${linkRules}
  a {
    flex: none;
    padding: 0 ${({ theme }) => themeSpace(theme, 'md')};
    border: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')};
    border-radius: ${({ theme }) => themeRadius(theme, 'full')};
    color: ${({ theme }) => primaryText(theme)};
    ${({ theme }) => text(theme, 'body', { weight: 600 })}
  }
`
