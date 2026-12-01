import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { headingText, pageGutter, themeSpace, themeText } from '~/utils/themeTokens'
import { contentColumn } from '../Landing/sections/shared/styles'

/** The heading of the page: the breadcrumb and the name, at the start of the home page's content column. */
export const Head = styled.header`
  box-sizing: border-box;
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  padding: ${({ theme }) => themeSpace(theme, 'xxl')} ${({ theme }) => pageGutter(theme)}px 0;
`

export const HeadInner = styled.div`
  ${({ theme }) => contentColumn(theme)}
`

export const Crumbs = styled.ol`
  display: flex;
  flex-wrap: wrap;
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'sm')};
  padding: 0;
  list-style: none;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}

  li + li::before {
    content: '/' / '';
    margin-inline: ${({ theme }) => themeSpace(theme, 'xs')};
  }
  a {
    color: inherit;
  }
  [aria-current] {
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
`

export const Title = styled.h1`
  margin: 0;
  overflow-wrap: anywhere;
  text-wrap: balance;
  ${({ theme }) => headingText(theme, 'h1')}
`

/** A page that could not be read: what happened and the way out. */
export const Notice = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`
