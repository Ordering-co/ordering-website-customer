import styled from 'styled-components'
import { getThemeCss } from '~/utils/themeCss'
import { themeSpace } from '~/utils/themeTokens'
import { ACCOUNT_PAGE, pageContainerRules, pageTitleRules } from '~ui/src/styles/Page'

export const SessionsListContainer = styled.div`
  /* the page keeps the footer under the fold while it is short: the screen minus the header and the footer (about four headers) */
  min-height: calc(100vh - 4 * var(--header-height, ${props => getThemeCss(props.theme, 'header').base.height}));
  min-height: calc(100dvh - 4 * var(--header-height, ${props => getThemeCss(props.theme, 'header').base.height}));
  /* the box of the account pages */
  ${props => pageContainerRules(props.theme, ACCOUNT_PAGE)}
`
export const Title = styled.h1`
  /* the h1 of the account pages, at the start of the box */
  ${props => pageTitleRules(props.theme)}
`

/* The sessions while they load, md apart. */
export const SessionsWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'md')};
`

/* What a retry or an activation leaves under the message of a state */
export const StateActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: ${props => themeSpace(props.theme, 'md')};
`
