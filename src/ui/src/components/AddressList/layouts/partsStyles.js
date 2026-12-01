import styled, { css } from 'styled-components'
import { themeColor, primaryText } from '~/utils/themeColors'
import {
  blockStill,
  headingText,
  themeBorderStyle,
  themeBorderWidth,
  themeIconSize,
  themeRadius,
  themeSpace,
  themeText
} from '~/utils/themeTokens'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { srOnlyCss } from '~ui/src/styles/Rules'

/* What the two designs of the full address list share : the tag of an address, its two lines and notes, the
   "used for ordering" mark, the search field and the confirmation of a delete. */

export const phone = `@media (width < ${MOBILE_WEB_MAX_WIDTH}px)`

// Text that holds an address of any script: it keeps its own direction and breaks anywhere before it overflows
export const wrapText = css`
  min-width: 0;
  overflow-wrap: anywhere;
`

export const Heading = styled.h2`
  ${({ theme }) => headingText(theme, 'h4')}
  margin: 0;
  ${wrapText}
`

export const TagName = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  ${wrapText}
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight'], weight: 700 })}
  color: ${({ theme }) => themeColor(theme, 'text')};

  svg {
    flex: none;
    width: ${({ theme }) => themeIconSize(theme, 'md')};
    height: ${({ theme }) => themeIconSize(theme, 'md')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
  }
`

export const CircleBox = styled.span`
  display: inline-flex;
  flex: none;
`

export const InUse = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  color: ${({ theme }) => primaryText(theme)};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'], weight: 600 })}

  svg {
    flex: none;
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
`

export const Lines = styled.p`
  display: flex;
  flex-direction: column;
  margin: 0;
  ${wrapText}
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}

  span + span {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
  }
`

export const Notes = styled.p`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin: ${({ theme }) => themeSpace(theme, 'sm')} 0 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  ${wrapText}

  svg {
    flex: none;
    margin-top: ${({ theme }) => themeSpace(theme, 'xxs')};
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
`

export const SearchBox = styled.div`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'lg')};
  ${blockStill}
`

export const NoMatch = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  border: ${({ theme }) => themeBorderWidth(theme, 'thin', { fixed: true })} dashed ${({ theme }) => themeColor(theme, 'border_strong')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}

  p {
    margin: 0;
    ${wrapText}
  }
`

/* The address a delete names, in the confirmation: the same tag and lines as its row */
export const DeleteBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};

  .delete-address {
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'xs')};
    ${wrapText}
  }
  .delete-note {
    margin: 0;
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'], weight: 600 })}
  }
  .delete-warning {
    margin: 0;
    padding: ${({ theme }) => themeSpace(theme, 'md')};
    border-radius: ${({ theme }) => themeRadius(theme, 'md')};
    background: ${({ theme }) => themeColor(theme, 'warning_subtle')};
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }
`

export const DeleteActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin-top: ${({ theme }) => themeSpace(theme, 'lg')};

  ${phone} {
    flex-direction: column-reverse;
    align-items: stretch;
  }
`

// The name of a live change (the address now used for ordering), for assistive technology only
export const Announce = styled.p`
  ${srOnlyCss}
`

export const hairline = (theme) => `${themeBorderWidth(theme, 'thin', { fixed: true })} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`
