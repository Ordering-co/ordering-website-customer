import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { themeSpace, themeText } from '~/utils/themeTokens'

// Apart from ./styles (the header's, in the entry chunk): these belong to the chip's sheet, which loads when it opens.

// The chosen store at the top of the chip's sheet (a franchise's site): its name and address, "Change store" at the end
export const OrderContextStore = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  ${({ theme }) => `gap: ${themeSpace(theme, 'md')}; padding-bottom: ${themeSpace(theme, 'md')};`}
`

export const OrderContextStoreName = styled.p`
  margin: 0;
  ${({ theme }) => css`
    ${themeText(theme, 'h4', { props: ['size', 'weight', 'line'] })}
    color: ${themeColor(theme, 'text')};
  `}
`

export const OrderContextStoreAddress = styled.p`
  margin: 0;
  ${({ theme }) => css`
    ${themeText(theme, 'body', { props: ['size', 'line'] })}
    color: ${themeColor(theme, 'text_muted')};
  `}
`
