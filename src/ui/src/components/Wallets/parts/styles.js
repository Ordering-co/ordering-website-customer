import styled, { css } from 'styled-components'
import { themeColor, primaryText } from '~/utils/themeColors'
import {
  blockStill,
  headingText,
  themeBorderStyle,
  themeBorderWidth,
  themeIconSize,
  themeMedia,
  themeRadius,
  themeSize,
  themeSpace,
  themeText
} from '~/utils/themeTokens'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { ACCOUNT_PAGE, pageContainerRules, pageTitleRules } from '~ui/src/styles/Page'
import { cardBoxCss } from '~ui/src/styles/Card'
import { artPlateCss } from '~ui/src/styles/Logo'
import { fieldMessageCss } from '~ui/src/styles/Field'
import { srOnlyCss } from '~ui/src/styles/Rules'

/* What the two designs of the wallet page share : the box of the page, the title, the blocks, the
   movements, the gift cards. Every value is the theme's. */

export const phone = `@media (width < ${MOBILE_WEB_MAX_WIDTH}px)`

export const hairline = (theme) => `${themeBorderWidth(theme, 'thin', { fixed: true })} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`

// Text that holds a name of any script: it breaks anywhere before it overflows
export const wrapText = css`
  min-width: 0;
  overflow-wrap: anywhere;
`

// The box of the account pages (components.account_page); the design inside it is the page's own
export const Page = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 70dvh;
  ${({ theme }) => pageContainerRules(theme, ACCOUNT_PAGE)}
  ${blockStill}
`

export const Title = styled.h1`
  ${({ theme }) => headingText(theme, 'h1')}
  ${({ theme }) => pageTitleRules(theme)}
  ${wrapText}
  ${blockStill}
`

export const Lede = styled.p`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'xl')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  ${wrapText}
`

export const VisuallyHidden = styled.p`
  ${srOnlyCss}
`

// A block of the page: its title and what it holds, `lg` apart
export const Block = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
  scroll-margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
  ${blockStill}
`

export const BlockTitle = styled.h2`
  margin: 0;
  ${({ theme }) => headingText(theme, 'h3')}
  ${wrapText}
`

export const Text = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  ${wrapText}
`

/* The card of a balance (alone, in the tabs' panel): the theme's card with its inner space */
export const BalanceBox = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  ${({ theme }) => cardBoxCss(theme, 'card', { padding: true })}
  ${blockStill}
`

export const BalanceTop = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;

  .glyph {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: ${({ theme }) => themeSize(theme, 'xl')};
    height: ${({ theme }) => themeSize(theme, 'xl')};
    border-radius: 50%;
    background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
    color: ${({ theme }) => primaryText(theme)};

    svg {
      width: ${({ theme }) => themeIconSize(theme, 'lg')};
      height: ${({ theme }) => themeIconSize(theme, 'lg')};
    }
  }

  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
`

export const Figure = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => headingText(theme, 'h2')}
  font-variant-numeric: tabular-nums;
  ${wrapText}

  .unit {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }
`

export const Caption = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  ${wrapText}
`

// What the loyalty level shows: its image (or the trophy) and its name
export const Level = styled.p`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: 0;
  padding-top: ${({ theme }) => themeSpace(theme, 'md')};
  border-top: ${({ theme }) => hairline(theme)};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight'], weight: 600 })}
  ${wrapText}

  .mark {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: ${({ theme }) => themeSize(theme, 'md')};
    height: ${({ theme }) => themeSize(theme, 'md')};
    border-radius: 50%;
    overflow: hidden;
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    /* the theme's placeholder in dark mode */
    img[data-art-plate] {
      ${({ theme }) => artPlateCss(theme)}
    }
    svg {
      width: ${({ theme }) => themeIconSize(theme, 'md')};
      height: ${({ theme }) => themeIconSize(theme, 'md')};
    }
  }
`

/* The movements: a block of its own; a group by month, one card with divided rows */
export const MovementsBlock = styled(Block)`
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
`

export const MonthGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;

  h3 {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'label', { props: ['size', 'line', 'weight'], weight: 600 })}
    text-transform: capitalize;
  }
`

export const Rows = styled.ul`
  margin: 0;
  padding: 0 ${({ theme }) => themeSpace(theme, 'lg')};
  list-style: none;
  ${({ theme }) => cardBoxCss(theme, 'card')}
  ${blockStill}
`

export const Row = styled.li`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  padding: ${({ theme }) => themeSpace(theme, 'md')} 0;

  & + & {
    border-top: ${({ theme }) => hairline(theme)};
  }

  .arrow {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: ${({ theme }) => themeSize(theme, 'md')};
    height: ${({ theme }) => themeSize(theme, 'md')};
    border-radius: 50%;
    background: ${({ theme }) => themeColor(theme, 'danger_subtle')};
    color: ${({ theme }) => themeColor(theme, 'danger_text')};

    &.in {
      background: ${({ theme }) => themeColor(theme, 'success_subtle')};
      color: ${({ theme }) => themeColor(theme, 'success_text')};
    }
    svg {
      width: ${({ theme }) => themeIconSize(theme, 'md')};
      height: ${({ theme }) => themeIconSize(theme, 'md')};
    }
  }

  .what {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;

    .title {
      margin: 0;
      color: ${({ theme }) => themeColor(theme, 'text')};
      ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight'], weight: 600 })}
      ${wrapText}
    }
    .when {
      margin: 0;
      color: ${({ theme }) => themeColor(theme, 'text_muted')};
      ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
    }
  }

  .amount {
    flex: none;
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'danger_text')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight'], weight: 700 })}
    font-variant-numeric: tabular-nums;
    text-align: end;

    &.in {
      color: ${({ theme }) => themeColor(theme, 'success_text')};
    }
  }
`

export const MoreRow = styled.div`
  display: flex;
  justify-content: center;
`

/* The loading state has the final shape: the rows are as high as a real one, and a row never overflows a phone */
export const SkeletonRows = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  overflow: hidden;
`

export const SkeletonBox = styled.div`
  min-width: 0;
  height: calc(${({ theme, $size }) => themeSize(theme, $size || 'xl')} * ${({ $lines }) => $lines || 1});
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
`

/* The gift cards: blocks of the same width (the column beside the movements, or the view of their own) */
export const GiftColumn = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xxl')};
  min-width: 0;
  scroll-margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
`

export const GiftBlock = styled(Block)`
  ${({ theme }) => cardBoxCss(theme, 'card', { padding: true })}
`

export const FoldHeading = styled.h2`
  margin: 0;
`

// The label of the button that folds a block: a long title (or a long translation) wraps instead of leaving the button
export const FoldLabel = styled.span`
  min-width: 0;
  white-space: normal;
  overflow-wrap: anywhere;
`

export const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
`

export const FieldWrap = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
`

export const FieldError = styled.p`
  ${({ theme }) => fieldMessageCss(theme, { error: true })}
`

export const Notice = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'lg')};
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'xl')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  border: ${({ theme }) => hairline(theme)};
  background: ${({ theme, $tone }) => themeColor(theme, { success: 'success_subtle', danger: 'danger_subtle' }[$tone] || 'info_subtle')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  ${wrapText}

  .glyph {
    display: inline-flex;
    flex: none;
    margin-top: ${({ theme }) => themeSpace(theme, 'xxs')};

    svg {
      width: ${({ theme }) => themeIconSize(theme, 'md')};
      height: ${({ theme }) => themeIconSize(theme, 'md')};
    }
  }
  .copy {
    flex: 1;
    min-width: 0;
    margin: 0;
  }
  p {
    margin: 0;
  }
`

export const Amounts = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const AmountLabel = styled.span`
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  font-variant-numeric: tabular-nums;

  small {
    ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  }
`

export const MineList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: 0;
  padding: 0;
  list-style: none;
`

export const MineItem = styled.li`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  padding: ${({ theme }) => themeSpace(theme, 'md')} 0;

  & + & {
    border-top: ${({ theme }) => hairline(theme)};
  }

  .top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
    min-width: 0;
  }
  .info {
    display: flex;
    flex-direction: column;
    min-width: 0;

    .amount {
      margin: 0;
      color: ${({ theme }) => themeColor(theme, 'text')};
      ${({ theme }) => themeText(theme, 'body_lg', { props: ['size', 'line', 'weight'], weight: 700 })}
      font-variant-numeric: tabular-nums;
    }
    .meta {
      margin: 0;
      color: ${({ theme }) => themeColor(theme, 'text_muted')};
      ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
      ${wrapText}
    }
  }
`

/* The layouts: sections one under the other (the classic panel), and the single page's two columns */
export const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  min-width: 0;
`

export const TabsSpace = styled.div`
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xl')};
  min-width: 0;
`

export const BackRow = styled.div`
  display: flex;
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'lg')};
`

// The single page: movements and balances in the main column, the gift cards beside it (under it on a phone)
export const Columns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${({ theme }) => themeSpace(theme, 'xxl')};
  min-width: 0;

  @media (width >= ${MOBILE_WEB_MAX_WIDTH}px) {
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    align-items: start;
  }
`

// The balance cards: one beside the other only when each has the room to say what it is for on a line or two (a narrow main
// column next to the gift cards stacks them), one under the other on a phone
export const CardsGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;

  @media (width >= ${MOBILE_WEB_MAX_WIDTH}px) {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, ${({ theme }) => themeMedia(theme, '5xl')}), 1fr));
  }
`

// The amount at the end of a balance card, the largest text of it
export const CardFigure = styled.span`
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => headingText(theme, 'h3')}
  font-variant-numeric: tabular-nums;
`

export const CardCaption = styled.span`
  display: block;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
`
