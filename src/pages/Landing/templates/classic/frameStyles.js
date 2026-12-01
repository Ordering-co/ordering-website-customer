import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { pageGutter, themeSpace, themeText } from '~/utils/themeTokens'
import { sectionTitleTextCss } from '~ui/src/styles/SectionHeader'
import { classicColumn, COMPACT, REVIEWS_SPLIT, TABLET } from './theme'

// One band of the page: the theme's page color (the alternate surface every second band: ClassicPage), the space
// of `classic_section_space` above and below, the page's sides as padding outside the column.
export const Band = styled.section`
  box-sizing: border-box;
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body')}
  padding: var(--classic-space) ${({ theme }) => pageGutter(theme)}px;
`

export const Inner = styled.div`
  ${({ theme }) => classicColumn(theme)}
`

export const Head = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xxl')};

  @media (max-width: ${COMPACT}px) {
    margin-bottom: ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

export const Title = styled.h2`
  margin: 0;
  text-wrap: balance;
  ${({ theme }) => sectionTitleTextCss(theme, { level: 'h2' })}
`

// the line under a section's title: it belongs to the title (a small gap above) and the content starts a section's gap below it
export const Lead = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'xs')} 0 ${({ theme }) => themeSpace(theme, 'xxl')};
  ${Head}:has(+ &) { margin-bottom: 0; }
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body_lg')}
`

// a link beside a title: on a phone the section's own card leads there
export const HeadLink = styled.span`
  @media (max-width: ${COMPACT}px) {
    display: none;
  }
`

// a title on the side and what it heads beside it (the FAQ); one column when there is no room for both
export const Split = styled.div`
  display: grid;
  grid-template-columns: ${REVIEWS_SPLIT};
  column-gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  row-gap: ${({ theme }) => themeSpace(theme, 'xl')};
  align-items: ${({ $baseline }) => ($baseline ? 'baseline' : 'start')};

  @media (max-width: ${TABLET}px) {
    grid-template-columns: minmax(0, 1fr);
  }
`
