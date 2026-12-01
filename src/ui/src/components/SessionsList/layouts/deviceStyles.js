import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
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
import { cardBoxCss } from '~ui/src/styles/Card'
import { focusRingCss } from '~ui/src/styles/Focus'
import { phone, wrapText } from '../parts'

/* This device and the others (`device`, implementation notes): this device in a card of its own, with the way out of it and,
   folded, the way out of everywhere; under it the other devices grouped by when they signed in, each with its sign out
   confirmed in its own row; beside them (under them on a phone) what to do with a device that is not recognized. */

export const Layout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  align-items: start;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  ${blockStill}

  ${phone} {
    grid-template-columns: minmax(0, 1fr);
  }
`

export const Main = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  min-width: 0;
`

/* This device's card (components.card) on the primary's subtle fill: the one that is yours */
export const ThisCard = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
  ${({ theme }) => cardBoxCss(theme, 'card', { padding: true })}
  background: ${({ theme }) => themeColor(theme, 'primary_subtle')};

  .head {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'lg')};
    min-width: 0;
  }

  .text {
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'xs')};
    min-width: 0;
  }

  .title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
    margin: 0;
    ${({ theme }) => headingText(theme, 'h4')}
    ${wrapText}
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
  }

  .fold {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
    padding-top: ${({ theme }) => themeSpace(theme, 'md')};
    border-top: ${({ theme }) => themeBorderWidth(theme, 'thin', { fixed: true })} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')};
  }

  .folded {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
  }

  .folded p {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
    ${wrapText}
  }
`

export const Others = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
  }

  h2 {
    margin: 0;
    ${({ theme }) => headingText(theme, 'h3')}
    ${wrapText}
  }

  h2:focus-visible {
    ${({ theme }) => focusRingCss(theme)}
  }
`

export const Group = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};

  h3 {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'label', { props: ['size', 'line', 'weight'] })}
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
    margin: 0;
    padding: 0;
    list-style: none;
  }
`

/* A device that is not this one: a card of the theme with its sign out; asked, its row holds the question */
export const Item = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
  ${({ theme }) => cardBoxCss(theme, 'card', { padding: true })}
  ${blockStill}

  .info {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'xs')};
    min-width: min(100%, 14ch);
    ${wrapText}
  }
`

/* The question of a sign out, in the row of the device it names */
export const Question = styled.div`
  display: flex;
  flex: 1 1 100%;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'danger_subtle')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${wrapText}

  p {
    margin: 0;
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }

  .title {
    ${({ theme }) => themeText(theme, 'label', { props: ['size', 'line', 'weight'] })}
  }

  .title:focus-visible {
    ${({ theme }) => focusRingCss(theme)}
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
  }
`

/* No other device: said as good news */
export const Positive = styled.p`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin: 0;
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'success_subtle')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  ${wrapText}

  svg {
    flex: none;
    margin-top: ${({ theme }) => themeSpace(theme, 'xxs')};
    width: ${({ theme }) => themeIconSize(theme, 'md')};
    height: ${({ theme }) => themeIconSize(theme, 'md')};
    color: ${({ theme }) => themeColor(theme, 'success_text')};
  }
`

export const Help = styled.aside`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  ${({ theme }) => cardBoxCss(theme, 'card', { padding: true })}

  h2 {
    margin: 0;
    ${({ theme }) => headingText(theme, 'h4')}
    ${wrapText}
  }

  p {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
    ${wrapText}
  }

  ol {
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    margin: 0;
    padding-inline-start: ${({ theme }) => themeSpace(theme, 'xl')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
    ${wrapText}
  }
`
