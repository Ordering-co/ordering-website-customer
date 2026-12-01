import styled from 'styled-components'
import { themeColor, primaryText } from '~/utils/themeColors'
import { blockStill, themeIconSize, themeSize, themeSpace, themeText, themePartText, themePart } from '~/utils/themeTokens'

/* The design `topics` of the help page: a list of rows that opens each topic on its own page. */

const text = (theme, style, extra) => themeText(theme, style, { props: ['size', 'line', 'weight', 'family'], ...extra })

// The page: a column of about 70 characters of text, centered
export const Column = styled.div`
  min-width: 0;
  max-width: 54em;
  margin-inline: auto;
`

export const TopicList = styled.ul`
  list-style: none;
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'xl')};
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  ${({ theme }) => blockStill(theme)}
`

export const TopicItem = styled.li`
  display: block;
  margin: 0;
  padding: 0;
`

// The circle with the topic's icon
export const RowIcon = styled.span`
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: ${({ theme }) => themeSize(theme, 'md')};
  height: ${({ theme }) => themeSize(theme, 'md')};
  border-radius: 50%;
  background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
  color: ${({ theme }) => primaryText(theme)};
  svg { width: ${({ theme }) => themeIconSize(theme, 'md')}; height: ${({ theme }) => themeIconSize(theme, 'md')}; }
`

export const RowBody = styled.span`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  overflow-wrap: anywhere;
  .name { ${({ theme }) => themePartText(theme, 'help_topic', 'base.text', { weight: 600 })} }
  .desc { ${({ theme }) => text(theme, 'body')} color: ${({ theme }) => themeColor(theme, 'text_muted')}; }
`

/* The chevron at the end of a row, in components.help_topic chevron_color (on the svg, so the row's hover color does not
   reach it; its size, chevron_size, is the ChevronIcon's). */
export const RowChevron = styled.span`
  display: inline-flex;
  flex-shrink: 0;
  line-height: 0;
  svg { ${({ theme }) => themePart(theme, 'help_topic', { color: 'base.chevron_color' })} }
`

/* The crumbs over the topic's title: Help, a chevron, the topic. Each crumb keeps the 44 px of a touch area. */
export const Crumbs = styled.ol`
  list-style: none;
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'xs')};
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  li {
    display: inline-flex;
    align-items: center;
    min-width: 0;
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => text(theme, 'caption')}
    overflow-wrap: anywhere;
  }
  svg { margin-inline: ${({ theme }) => themeSpace(theme, 'xs')}; color: ${({ theme }) => themeColor(theme, 'text_muted')}; }
`

export const Updated = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'xs')} 0 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => text(theme, 'caption')}
`

export const Reading = styled.div`
  margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
`

// What follows a topic: "Didn't solve your question?" and the other topics
export const After = styled.div`
  margin-top: ${({ theme }) => themeSpace(theme, 'xxl')};
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  > section > button { margin-bottom: ${({ theme }) => themeSpace(theme, 'md')}; }
`
