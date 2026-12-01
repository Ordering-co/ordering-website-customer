import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import {
  blockStill,
  headingText,
  radiusBelowPill,
  themeBorderStyle,
  themeBorderWidth,
  themeIconSize,
  themeRadius,
  themeShadow,
  themeSize,
  themeSpace,
  themeText
} from '~/utils/themeTokens'
import { fieldGap } from '~ui/src/styles/Field'
import { logoPlateCss } from '~ui/src/styles/Logo'
import { srOnlyCss } from '~ui/src/styles/Rules'

/* What the two designs of the new-password page draw the same way : the rule under the password, its
   strength, the status of the link, the box of an outcome (expired link, success) and the request of a new link. */

export const SrOnly = styled.span`
  ${srOnlyCss}
`

// The rules under a password field: each says what it asks and whether it is met
export const Rules = styled.ul`
  list-style: none;
  margin: ${({ theme }) => themeSpace(theme, 'xs')} 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
`

export const Rule = styled.li`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  min-width: 0;
  overflow-wrap: anywhere;
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  color: ${({ theme }) => themeColor(theme, 'text_muted')};

  svg {
    flex: none;
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }

  &[data-met] {
    color: ${({ theme }) => themeColor(theme, 'success_text')};
  }
`

// The strength of the password: three bars that fill as it grows, and its word
export const Strength = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-top: ${({ theme }) => themeSpace(theme, 'xs')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
`

export const StrengthBars = styled.span`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  flex: 1;
  min-width: 0;

  > span {
    height: ${({ theme }) => themeSpace(theme, 'xs')};
    border-radius: ${({ theme }) => themeRadius(theme, 'full')};
    background: ${({ theme }) => themeColor(theme, 'border')};
  }

  &[data-level='1'] > span:nth-child(-n + 1) {
    background: ${({ theme }) => themeColor(theme, 'danger')};
  }
  &[data-level='2'] > span:nth-child(-n + 2) {
    background: ${({ theme }) => themeColor(theme, 'warning')};
  }
  &[data-level='3'] > span {
    background: ${({ theme }) => themeColor(theme, 'success')};
  }
`

export const StrengthWord = styled.span`
  flex: none;
  min-width: 0;
`

// What the page says about the link: one line with its icon
export const LinkStatus = styled.p`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  color: ${({ theme }) => themeColor(theme, 'text_muted')};

  svg {
    flex: none;
    width: ${({ theme }) => themeIconSize(theme, 'md')};
    height: ${({ theme }) => themeIconSize(theme, 'md')};
  }

  &[data-status='valid'] svg {
    color: ${({ theme }) => themeColor(theme, 'success_text')};
  }
`

// An outcome that takes the form's place: its icon, what happened, what to do
export const Outcome = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => fieldGap(theme)};
  width: 100%;
  min-width: 0;
  text-align: center;
  overflow-wrap: anywhere;

  h2, p {
    margin: 0;
  }
  h2 {
    ${({ theme }) => headingText(theme, 'h3')}
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
  p {
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
  }
`

export const OutcomeIcon = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: ${({ theme }) => themeSpace(theme, 'sm')};
  border-radius: ${({ theme }) => themeRadius(theme, 'full')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};

  svg {
    width: ${({ theme }) => themeIconSize(theme, 'lg')};
    height: ${({ theme }) => themeIconSize(theme, 'lg')};
  }

  &[data-tone='success'] {
    color: ${({ theme }) => themeColor(theme, 'success_text')};
    background: ${({ theme }) => themeColor(theme, 'success_subtle')};
  }
  &[data-tone='warning'] {
    color: ${({ theme }) => themeColor(theme, 'warning_text')};
    background: ${({ theme }) => themeColor(theme, 'warning_subtle')};
  }
`

// The request of a new link: its email field and its button, in a column
export const RequestForm = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => fieldGap(theme)};
  width: 100%;
  text-align: start;
`

// The word that tells the request was sent (or failed), under the button
export const RequestNote = styled.p`
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
  text-align: center;
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  color: ${({ theme }) => themeColor(theme, 'text_muted')};

  &[data-tone='success'] {
    color: ${({ theme }) => themeColor(theme, 'success_text')};
  }
  &[data-tone='error'] {
    color: ${({ theme }) => themeColor(theme, 'danger_text')};
  }
`

// "I have the codes from the email": the closed disclosure of the page without a link
export const CodesDisclosure = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => fieldGap(theme)};
  width: 100%;

`

// The panel of the link check design: the page of access, a card in the middle of the room under the header
export const AccessPage = styled.div`
  display: flex;
  justify-content: center;
  align-items: flex-start;
  box-sizing: border-box;
  width: 100%;
  padding: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'background')};
`

export const AccessPanel = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  box-sizing: border-box;
  width: 100%;
  /* a form column: 7.5 control heights of the theme (a card narrower than the page, never wider than it) */
  max-width: calc(7.5 * ${({ theme }) => themeSize(theme, 'xl')});
  padding: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'lg')};
  /* a pill theme (radius "full") would turn a card this tall into an oval that its own fields stick out of: the pill never
     rounds past the padding that keeps the content in (another radius is the theme's) */
  border-radius: ${({ theme }) => radiusBelowPill(theme, themeRadius(theme, 'lg'), themeSpace(theme, 'xl'))};
  border: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  box-shadow: ${({ theme }) => themeShadow(theme, 'sm')};
  ${({ theme }) => blockStill(theme)}

  > img {
    display: block;
    max-width: 100%;
    ${({ theme }) => logoPlateCss(theme)}
  }
`

export const AccessTitle = styled.h1`
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
  text-align: center;
  ${({ theme }) => headingText(theme, 'h2')}
  color: ${({ theme }) => themeColor(theme, 'text')};
`

export const AccessForm = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => fieldGap(theme)};
  width: 100%;
`
