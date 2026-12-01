import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { themeBorderStyle, themeBorderWidth, themeIconSize, themeSpace, themeText, blockStill } from '~/utils/themeTokens'

/* The blocks of the one page design (implementation notes, `single_page`): When and where, Who the order is for, Payment and
   the tip are parts of one sheet, not cards: a hairline and room between them, each with its heading and, when it
   has one, its state (done, missing). The checkout's own columns, summary card and bar stay as they are. */
export const PageBlock = styled.section`
  box-sizing: border-box;
  min-width: 0;
  padding: ${props => themeSpace(props.theme, 'xl')} 0;
  border-top: ${props => themeBorderWidth(props.theme, 'thin', { fixed: true })} ${props => themeBorderStyle(props.theme)} ${props => themeColor(props.theme, 'border')};
  ${props => blockStill(props.theme)}

  &:first-of-type {
    border-top: 0;
    padding-top: 0;
  }

  .block-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: ${props => themeSpace(props.theme, 'md')};
    margin: 0 0 ${props => themeSpace(props.theme, 'md')};
    min-width: 0;
  }
  .block-head h2 {
    flex: 1;
    min-width: 0;
    margin: 0;
    overflow-wrap: anywhere;
    ${props => themeText(props.theme, 'h4', { props: ['size', 'line', 'weight', 'family'], weight: 700 })}
    color: ${props => themeColor(props.theme, 'text')};
  }
  .block-state {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: ${props => themeSpace(props.theme, 'xs')};
    ${props => themeText(props.theme, 'body', { props: ['size', 'line', 'weight'], weight: 600 })}
  }
  .block-state svg {
    flex: none;
    width: ${props => themeIconSize(props.theme, 'sm')};
    height: ${props => themeIconSize(props.theme, 'sm')};
  }
  .block-state[data-state='ok'] {
    color: ${props => themeColor(props.theme, 'success')};
  }
  .block-state[data-state='missing'] {
    color: ${props => themeColor(props.theme, 'danger_text')};
  }
  .block-body {
    display: flex;
    flex-direction: column;
    gap: ${props => themeSpace(props.theme, 'md')};
    min-width: 0;
  }
  /* the pieces inside keep their own look; the block's gap is the rhythm between them */
  .block-body > * {
    margin-top: 0 !important;
    margin-bottom: 0 !important;
  }
`
