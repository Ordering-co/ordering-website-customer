import styled from 'styled-components'
import { pageGutter, themeSpace } from '~/utils/themeTokens'
import { sectionTitleTextCss } from '~ui/src/styles/SectionHeader'
import { HOME_CONTENT_WIDTH } from '~ui/src/components/HomeExplore/styles'

// "What are you in the mood for?": the home's section of the store types. Its sides are the page's gutter; the types
// row (components.business_types) draws itself.
export const TypesSection = styled.section`
  box-sizing: border-box;
  width: 100%;
  /* centered, not edge to edge on a big screen */
  max-width: ${HOME_CONTENT_WIDTH};
  margin-inline: auto;
  padding: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => pageGutter(theme)}px 0;
`

export const TypesTitle = styled.h2`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')};
  text-wrap: balance;
  overflow-wrap: anywhere;
  ${({ theme }) => sectionTitleTextCss(theme, { level: 'h2' })}
`
