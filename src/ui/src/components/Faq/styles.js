import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { motionCss } from '~/utils/themeMotion'
import { themeBorderStyle, themeBorderWidth, themeSpace, themeText } from '~/utils/themeTokens'

const line = (theme) => `${themeBorderWidth(theme, 'thin')} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`
// a line of an answer stays readable however wide the column is
const MEASURE = '70ch'

export const List = styled.div`
  min-width: 0;
  border-top: ${({ theme }) => line(theme)};
`

export const Item = styled.details`
  border-bottom: ${({ theme }) => line(theme)};
`

export const Marker = styled.span`
  display: inline-flex;
  flex: none;
  ${({ theme }) => motionCss(theme, 'button', ['transform'])}

  details[open] > summary & {
    transform: rotate(180deg);
  }
`

export const Question = styled.summary`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  /* a touch target: the theme's large space is its floor */
  min-height: ${({ theme }) => themeSpace(theme, 'xxxl')};
  padding-block: ${({ theme }) => themeSpace(theme, 'lg')};
  list-style: none;
  cursor: pointer;

  &::-webkit-details-marker {
    display: none;
  }
`

export const QuestionText = styled.h3`
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
  text-wrap: balance;
  ${({ theme, $variant }) => themeText(theme, $variant === 'editorial' ? 'h3' : 'h4')}
`

export const Answer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding-bottom: ${({ theme }) => themeSpace(theme, 'xl')};
`

export const AnswerText = styled.p`
  margin: 0;
  max-width: ${MEASURE};
  white-space: pre-line;
  overflow-wrap: anywhere;
  ${({ theme }) => themeText(theme, 'body')}
`

// a link the answer writes in its text
export const TextLink = styled.a`
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 0.18em;
`

export const AnswerLinks = styled.div`
  display: flex;
  flex-wrap: wrap;
  column-gap: ${({ theme }) => themeSpace(theme, 'xl')};
  row-gap: ${({ theme }) => themeSpace(theme, 'sm')};
`
