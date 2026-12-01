import styled from 'styled-components'
import { themeSize, themeSpace } from '~/utils/themeTokens'
import { ACCOUNT_PAGE, pageContainerRules, pageTitleGap, pageTitleText } from '~ui/src/styles/Page'
import { srOnlyCss } from '~ui/src/styles/Rules'

export const Container = styled.div`
  /* the box of the account pages */
  ${props => pageContainerRules(props.theme, ACCOUNT_PAGE)}
`

export const Header = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;

  /* the page's title (the theme's h1) and its action, one title gap over
     the cards */
  ${({ theme }) => `
    gap: ${themeSpace(theme, 'md')};
    margin-bottom: ${pageTitleGap(theme)};
    h1 {
      margin: 0;
      min-width: 0;
      overflow-wrap: anywhere;
      ${pageTitleText(theme)}
    }
  `}
`

export const CardsList = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'md')};
`

/* What a retry or an add leaves under the message of a state */
export const StateActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: ${props => themeSpace(props.theme, 'md')};
`

// The name of a change (a card removed), for assistive technology only
export const Announce = styled.p`
  ${srOnlyCss}
`

/* the height the Braintree card form needs (its iframe): 8.5 times the xl
   size (476px by default; it was 480px) */
const formMinHeight = (theme) => `calc(8.5 * ${themeSize(theme, 'xl')})`

export const IframeWrapper = styled.div`
  width: 100%;
  min-height: ${props => formMinHeight(props.theme)};

  iframe {
    width: 100%;
    min-height: ${props => formMinHeight(props.theme)};
    border: none;
  }
`
