import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { blockStill, cardHoverCss, headingText, themeIconSize, themePart, themeSpace, themeText } from '~/utils/themeTokens'
import { cardInnerControlCss, cardDecorationCss, stretchedCardCss } from '~ui/src/styles/Card'
import { srOnlyCss } from '~ui/src/styles/Rules'
import { phone, wrapText } from './orderPartsStyles'

/* The refined order card of My orders (`classic`): the store, what was ordered, how it goes and what to do next. It is
   the theme's order card (components.order_card: its box, its texts) with its title as the control that opens the
   order, its whole box the link's cover. */

export const Card = styled.article`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  ${({ theme }) => themePart(theme, 'order_card', { background: 'base.background', 'border-radius': 'base.radius', border: 'base.border', 'box-shadow': 'base.shadow', 'font-family': 'base.font_role' })}
  ${({ theme }) => blockStill(theme)}
  ${({ theme }) => cardHoverCss(theme, 'order_card')}
  ${({ theme }) => stretchedCardCss(theme, 'order_card')}
`

export const Top = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;

  .id {
    flex: 1;
    min-width: 0;
  }
  h3 {
    margin: 0;
    ${wrapText}
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => headingText(theme, 'h4')}
    ${({ theme }) => themePart(theme, 'order_card', { text: 'base.name', color: 'base.name_color' })}
  }
  .sub {
    margin: ${({ theme }) => themeSpace(theme, 'xxs')} 0 0;
    ${wrapText}
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
    ${({ theme }) => themePart(theme, 'order_card', { text: 'base.meta', color: 'base.meta_color' })}
  }
  .total {
    flex: none;
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight'], weight: 600 })}
    ${({ theme }) => themePart(theme, 'order_card', { color: 'base.total_color' })}
  }
  .chevron {
    flex: none;
    align-self: center;
    display: inline-flex;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => cardDecorationCss(theme)}
    svg {
      width: ${({ theme }) => themeIconSize(theme, 'md')};
      height: ${({ theme }) => themeIconSize(theme, 'md')};
    }
  }
  ${phone} {
    .chevron {
      display: none;
    }
  }
`

export const Meta = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
  ${({ theme }) => cardDecorationCss(theme)}

  .when {
    ${wrapText}
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }
`

export const Dishes = styled.p`
  margin: 0;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  ${wrapText}
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  ${({ theme }) => cardDecorationCss(theme)}
`

export const Note = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  ${({ theme }) => cardDecorationCss(theme)}
`

export const Steps = styled.div`
  ${({ theme }) => cardDecorationCss(theme)}
`

/* The actions are over the cover of the title: they work apart */
export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  ${({ theme }) => cardInnerControlCss(theme)}

  .favorite {
    margin-inline-start: auto;
  }
`

export const HiddenTitle = styled.span`
  ${srOnlyCss}
`
