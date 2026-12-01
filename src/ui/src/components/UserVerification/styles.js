import styled, { css } from 'styled-components'
import { timerCss } from '~ui/src/styles/Timer'
import { getThemeCss } from '~/utils/themeCss'
import { themeColor } from '~/utils/themeColors'
import { headingText, themeSpace, themeText, themeValue } from '~/utils/themeTokens'
import { alertAttrs, alertRules } from '~ui/src/styles/Alert'
import { fieldMessageCss, fieldGap } from '~ui/src/styles/Field'
import { pageTitleGap } from '~ui/src/styles/Page'
import { sectionTitleTextCss } from '~ui/src/styles/SectionHeader'
import { srOnlyCss } from '~ui/src/styles/Rules'

/* What the two designs of /verify share: the page that fills the room under the header, the title block, the messages
   (a warning, an error, a field's error), the countdowns and the line that holds a destination. */

// the page: the room under the header (no scroll of an empty page), the page's side space (lg) and xxl above and below
export const Container = styled.div`
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  flex-direction: row;
  ${({ theme }) => css`
    box-sizing: border-box;
    min-height: calc(100vh - var(--header-height, ${themeValue(theme, 'header', 'base.height')}px));
    min-height: calc(100dvh - var(--header-height, ${themeValue(theme, 'header', 'base.height')}px)); /* dvh = the visible viewport under mobile URL bars */
    padding: ${themeSpace(theme, 'xxl')} ${themeSpace(theme, 'lg')};
  `}
`

// The title (the page's h1) and the message under it: the title of the theme's h1 and the page title's space
// (components.section_header, page variant) to the form, less the form's gap that already separates them (never negative)
export const WrapperText = styled.div`
  display: flex;
  flex-direction: column;
  margin: 0 auto;
  text-align: center;
  h1 {
    ${props => headingText(props.theme, 'h1')}
  }
  ${({ theme }) => css`
    && h1 {
      margin: 0 0 ${themeSpace(theme, 'sm')};
      ${sectionTitleTextCss(theme, { level: 'h1' })}
    }
    && p {
      margin: 0;
    }
    margin-bottom: max(0px, calc(${pageTitleGap(theme)} - ${fieldGap(theme)}));
  `}
`

/* a warning alert of the theme (the phone must be updated), a status */
export const WarningText = styled.span.attrs(alertAttrs('warning'))`
  ${props => alertRules(props.theme, 'warning')}
`

/* what went wrong, in the page (never a window): the danger alert of the theme */
export const ErrorText = styled.span.attrs(alertAttrs('danger'))`
  ${props => alertRules(props.theme, 'danger')}
`

export const FieldError = styled.p`
  ${({ theme }) => fieldMessageCss(theme, { error: true })}
`

// what the page offers next to an error or a countdown: one or two actions in a row
export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
`

// the code's validity: a sentence of the page's body text (the time is the only thing in the theme's timer look, a heading
// size; a whole sentence in it wrapped over two lines on a phone and outweighed the title); the expired color when time is up
export const Expiry = styled.p`
  margin: 0;
  text-align: center;
  ${({ theme, $expired }) => css`
    && {
      display: block;
      width: auto;
      color: ${$expired ? getThemeCss(theme, 'timer').base.expired_color : themeColor(theme, 'text_muted')};
      ${themeText(theme, 'body')}
    }
  `}
`

// the time left of the code (components.timer: its text, color, background and rounding)
export const ExpiryTime = styled.span`
  ${({ theme }) => timerCss(theme)}
`

export const Muted = styled.p`
  margin: 0;
  text-align: center;
  overflow-wrap: anywhere;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
`

// where the code goes: what it is (Email, Phone) and the value in full, with its action at the end
export const Destination = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  > div {
    display: grid;
    min-width: 0;
    flex: 1 1 auto;
  }
  span {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption')}
  }
  strong {
    min-width: 0;
    overflow-wrap: anywhere;
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'body')}
    font-weight: bolder;
  }
`

// What changes on the page and a screen reader must say once (the code expired, a new one can be asked), never the seconds
export const Announce = styled.p`
  ${srOnlyCss}
`
