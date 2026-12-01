import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { themeSpace, themeText } from '~/utils/themeTokens'
import { fieldGap } from '~ui/src/styles/Field'

/* The refined page of today (`classic`, implementation notes): one column, centered, narrow (about 52ch, what the phone's 420 px was),
   with the row of the code's boxes the width of the column. */

export const Column = styled.form`
  display: flex;
  flex-direction: column;
  width: min(100%, 52ch);
  min-width: 0;
  gap: ${({ theme }) => fieldGap(theme)};
`

// "Step 1 of 2", over the title
export const StepLine = styled.p`
  margin: 0;
  text-align: center;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
`

// the code's boxes, xl above and below; the row takes the column's whole width, so six boxes keep their 44px on a
// 320px phone (implementation notes M5)
export const CodeBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: ${({ theme }) => themeSpace(theme, 'md')} 0;
`
