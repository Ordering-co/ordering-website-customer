import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { themeIconSize, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { cardBoxCss, cardPadding } from '~ui/src/styles/Card'

/* The classic profile, refined : the photo to one side and one card with the form from 768 px, the
   account's tabs over both. Every value is the theme's. */

export const ClassicGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  width: 100%;
  text-align: start;
  @media (min-width: 768px) {
    grid-template-columns: minmax(0, 1fr) minmax(0, 3fr);
    gap: ${({ theme }) => themeSpace(theme, 'xxl')};
    align-items: start;
  }
`

export const ClassicAside = styled.aside`
  min-width: 0;
  @media (min-width: 768px) {
    position: sticky;
    top: ${({ theme }) => themeSpace(theme, 'md')};
  }
`

export const ClassicMain = styled.div`
  min-width: 0;
`

export const PhotoLine = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
  margin: calc(-1 * ${({ theme }) => themeSpace(theme, 'md')}) 0 ${({ theme }) => themeSpace(theme, 'xl')};
  small {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line', 'weight', 'family'] })}
  }
`

export const AccountCard = styled.div`
  box-sizing: border-box;
  min-width: 0;
  ${({ theme }) => cardBoxCss(theme)}
  padding: ${({ theme }) => cardPadding(theme) ?? themeSpace(theme, 'lg')};
`

export const SessionBlock = styled.section`
  margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
  > h2 {
    margin: 0 0 ${({ theme }) => themeSpace(theme, 'sm')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight', 'family'], weight: 600 })}
  }
`

/* what the stores still ask of this account, over the form */
export const MissingNote = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'lg')};
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'warning_subtle')};
  color: ${({ theme }) => themeColor(theme, 'warning_text')};
  overflow-wrap: anywhere;
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight', 'family'] })}
  svg {
    flex: none;
    margin-top: ${({ theme }) => themeSpace(theme, 'xxs')};
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
`
