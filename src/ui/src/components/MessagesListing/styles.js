import React from 'react'
import styled, { css } from 'styled-components'
import { themeColor, primaryText } from '~/utils/themeColors'
import { logoPlateBackdropCss } from '~ui/src/styles/Logo'
import { themeBorderStyle, themeBorderWidth, themePart, themeRadius, themeShadow, themeSize, themeSpace, themeText, headingText, blockStill } from '~/utils/themeTokens'
import { badgeCss } from '~ui/src/styles/Badge'
import { themeSlot } from '~/utils/themeGroups'
import { getThemeCss } from '~/utils/themeCss'
import { bottomNavHeight } from '~ui/src/components/NavigationBar/styles'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeBreakpoint.mjs'
import { ACCOUNT_PAGE, pageContainerRules, pageTitleGap, pageTitleText } from '~ui/src/styles/Page'
import { srOnlyCss } from '~ui/src/styles/Rules'

// Below this width the list and the chat are two steps of one page (the list, then the chat full screen); from it,
// side by side.
const SPLIT_FROM = 1024
// The room of the third column (the order beside the chat) is measured in ems, which follow the browser's text size: a
// larger text gives the room back to the chat and, under it, the order is a strip under the chat's header.
// (`@container` is not an option: this styled-components drops the selector of an unknown at-rule.)
const PANEL_FROM = '87.5em'

export const MessagesListingContainer = styled.div`
  display: flex;
  flex-direction: column;
  margin: 0 auto;
  max-width: 85%;

  /* Keep the list header first while the list and chat scroll in their own panes. */
  --inbox-header-height: var(--header-height, ${({ theme }) => getThemeCss(theme, 'header').base.height});
  --inbox-bottom-nav-height: 0px;
  height: calc(100vh - var(--inbox-header-height) - var(--inbox-bottom-nav-height));
  height: calc(100dvh - var(--inbox-header-height) - var(--inbox-bottom-nav-height));

  @media (width < ${MOBILE_WEB_MAX_WIDTH}px) {
    --inbox-bottom-nav-height: ${({ theme }) => bottomNavHeight(theme)}px;
  }
  @media (min-width: ${SPLIT_FROM}px) {
    flex-direction: row;
  }
  /* on a phone the list is the page and the chat opens over it, full screen (nothing opens by itself) */
  @media (width < ${SPLIT_FROM}px) {
    &[data-view='chat'] [data-pane='list'],
    &[data-view='list'] [data-pane='chat'] {
      display: none;
    }
    &[data-view='chat'] [data-pane='chat'] {
      margin-top: 0;
    }
    /* the chat full screen starts at the app's header, not under the page's top padding */
    &[data-view='chat'] {
      padding-top: 0;
    }
  }

  /* The account page's padding is inside the space available to the inbox. */
  ${props => pageContainerRules(props.theme, ACCOUNT_PAGE)}
  ${props => blockStill(props.theme)}
`
export const OrderListItems = styled.div`
  flex: 1 1 0%;
  min-height: 0;
  margin-top: ${props => themeSpace(props.theme, 'xl')};
  overflow: hidden;
  /* the title on top, the list fills what is left. The list's
     lg at the sides (room for the cards' focus outline) is outside the
     page's box: the title and the cards line up with the box, as the other
     account pages' content; side by side only at the start (at the end it
     keeps the conversation lg away) */
  display: flex;
  flex-direction: column;
  margin-left: calc(-1 * ${props => themeSpace(props.theme, 'lg')});
  margin-right: calc(-1 * ${props => themeSpace(props.theme, 'lg')});
  @media (min-width: 1024px) {
    ${props => props.theme?.rtl ? 'margin-left: 0;' : 'margin-right: 0;'}
  }

  @media (min-width: 1024px) {
    margin-top: 0px;
    /* side by side, the list owns its width: the rows fill it */
    flex: 0 0 auto;
    width: min(100%, 52ch);
  }

  @media (min-width: 1300px){
    width: min(100%, 71ch);
  }
  /* with the order in a column of its own, the list is a narrower reading measure */
  ${({ $narrow }) => $narrow && css`
    @media (min-width: 1024px) {
      && { width: min(100%, 44ch); }
    }
  `}
  ${props => blockStill(props.theme)}
`
export const MessageContainer = styled.div`
  overflow: hidden;
  flex: 2 1 0%;
  min-height: 0;
  &:empty { display: none; }
  margin-top: ${props => themeSpace(props.theme, 'xl')};
  display: flex;

  @media (min-width: 1024px) {
    margin-top: 0px;
    height: 100%;
    flex: 1 1 0%;
  }
  ${props => blockStill(props.theme)}
`
export const ListHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'md')};
  box-sizing: border-box;
  /* the title at the top of the page's box, as on the other
     account pages; under it the page title's gap, less the list's top room
     for the cards' focus outline (sm) */
  flex: 0 0 auto;
  min-height: 0;
  padding: 0 ${props => themeSpace(props.theme, 'lg')};
  margin-bottom: calc(${props => pageTitleGap(props.theme)} - ${props => themeSpace(props.theme, 'sm')});
  ${props => blockStill(props.theme)}
`
export const Title = styled.h1`
  margin: 0;
  ${props => headingText(props.theme, 'h1')}
  /* the title of the account pages (components.account_page
     title and title_color), as the other pages of the account; its place
     and gap are the inbox's own (a column, not the pages' box) */
  ${props => `&& { ${pageTitleText(props.theme)} }`}
  ${props => blockStill(props.theme)}
`
export const OrderListContainer = styled.div`
  /* what is left under the title */
  flex: 1 1 auto;
  min-height: 0;
  ${props => blockStill(props.theme)}
`
export const OrdersListContainer = styled.div`
  height: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
  /* lg from the sides; room for the cards' focus outline */
  padding: ${props => themeSpace(props.theme, 'sm')} ${props => themeSpace(props.theme, 'lg')} 0;
  ${props => blockStill(props.theme)}
`

/* The two sections of the list (in progress, finished): a heading of the theme with the number of conversations
   beside it, as small as a label, and the rows under it. */
export const ListSection = styled.section`
  margin-bottom: ${props => themeSpace(props.theme, 'lg')};
  ${props => blockStill(props.theme)}
`
export const SectionHeading = styled.h2`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
  margin: 0 0 ${props => themeSpace(props.theme, 'md')};
  color: ${props => themeColor(props.theme, 'text')};
  ${props => themeText(props.theme, 'label', { props: ['size', 'weight', 'line'], weight: 600 })}
  ${props => blockStill(props.theme)}
`
export const SectionCount = styled.span`
  color: ${props => themeColor(props.theme, 'text_muted')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'weight'], weight: 400 })}
`
export const RowList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  /* md between the cards */
  li { margin-bottom: ${props => themeSpace(props.theme, 'md')}; }
  ${props => blockStill(props.theme)}
`

/* A conversation is a card of components.order_card (the base button's order-card appearance: its look, its hover and
   its keyboard focus are the theme's), lg between its logo and its text; the open one is its active background. */
export const RowContents = styled.span`
  position: relative;
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'lg')};
  width: 100%;
  min-width: 0;
  text-align: start;
  ${props => blockStill(props.theme)}
`
/* The row while loading: the same box as a conversation, not a control (no pointer, no hover) */
export const SkeletonRowBox = styled.div`
  min-height: calc(1.25 * ${props => themeSize(props.theme, 'xl')});
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'lg')};
  padding: ${props => themeSpace(props.theme, 'lg')};
  margin-bottom: ${props => themeSpace(props.theme, 'md')};
  ${props => themePart(props.theme, 'order_card', { background: 'base.background', 'border-radius': 'base.radius', border: 'base.border', 'box-shadow': 'base.shadow' })}
  ${props => blockStill(props.theme)}
`
export const RowBody = styled.span`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'xs')};
  /* the room of the unread count, at the end of the last line */
  padding-inline-end: ${props => props.$unread ? themeSpace(props.theme, 'xl') : 0};
`
export const RowLine = styled.span`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: ${props => themeSpace(props.theme, 'md')};
  min-width: 0;
`
/* the name identifies the conversation: it wraps before it is cut, never on one line with "…" */
export const RowName = styled.span`
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
  ${props => themeText(props.theme, 'body', { props: ['size', 'weight', 'line'], weight: props.$unread ? 700 : 600 })}
`
export const RowTime = styled.span`
  flex: 0 0 auto;
  color: ${props => themeColor(props.theme, 'text_muted')};
  ${props => themeText(props.theme, 'caption', { props: ['size'] })}
`
export const RowMeta = styled.span`
  min-width: 0;
  overflow-wrap: anywhere;
  color: ${props => themeColor(props.theme, 'text_muted')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
  /* the status in the theme's primary text, as the card of the orders */
  .status { color: ${props => primaryText(props.theme)}; }
`
export const SrOnly = styled.span`
  ${srOnlyCss}
`

export const WrapperImage = styled.div`
  flex: 0 0 auto;
  max-width: ${props => themeSize(props.theme, 'lg')};
  max-height: ${props => themeSize(props.theme, 'lg')};
  height: ${props => themeSize(props.theme, 'lg')};
  width: ${props => themeSize(props.theme, 'lg')};
  ${({ isSkeleton }) => !isSkeleton && css`
    border: ${props => themeBorderWidth(props.theme, 'thin')} ${props => themeBorderStyle(props.theme)} ${props => themeColor(props.theme, 'border')};
    border-radius: ${props => themeRadius(props.theme, 'md')};
    &, &:hover {
      box-shadow: ${props => themeShadow(props.theme, 'md')};
    }
  `}
  svg {
    width: 100%;
    height: 100%;
    padding: ${props => themeSpace(props.theme, 'sm')};
    box-sizing: border-box;
    border-radius: ${props => themeRadius(props.theme, 'full')};
    ${props => blockStill(props.theme)}
  }
  /* the logo is not a control: its shadow stays on hover */
  ${props => blockStill(props.theme)}
`
/* The unread count at the end of its row's last line (a count of components.badge: the variant and size of the chat's
   unread piece, chat_bubble.slots.unread) */
export const UnreadMessageCounter = styled.div`
  position: absolute;
  bottom: 0;
  inset-inline-end: 0;
  /* a badge has no shadow and does not react to the pointer */
  ${props => blockStill(props.theme)}
  ${props => badgeCss(props.theme, unreadBadge(props.theme))}
`
/* Something new without saying whose it is (the order has a store and a driver and the list does not say who wrote):
   a dot where the count would be */
export const UnreadMark = styled.span`
  position: absolute;
  bottom: 0;
  inset-inline-end: 0;
  display: inline-flex;
`

const unreadBadge = (theme) => {
  const slot = themeSlot(theme, 'chat_bubble', 'unread')
  return { variant: slot.variant, size: slot.size, count: true, weight: 600 }
}
const ImageStyled = styled.div`
  display: flex;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  position: relative;
  background-repeat: no-repeat;
  /* a logo mark is never cropped (contain, not cover) */
  background-size: contain;
  object-fit: contain;
  background-position: center;
  border-radius: ${props => themeRadius(props.theme, 'md')};
  ${props => blockStill(props.theme)}
  /* the store's logo without the file for this surface (entityLogo), on its plate */
  ${props => logoPlateBackdropCss(props.theme)}
`
export const Image = ({ plate, ...props }) => {
  return (
    <ImageStyled
      {...props}
      data-logo-plate={plate || undefined}
      style={{ backgroundImage: `url("${props.bgimage}")` }}
    >
      {props.children}
    </ImageStyled>
  )
}

export const LoadMoreButtonWrap = styled.div`
  display: flex;
  /* the button fills the box */
  flex-direction: column;
  align-items: stretch;
  width: 100%;

  /* md under it, as between the cards */
  margin-bottom: ${props => themeSpace(props.theme, 'md')};
  ${props => blockStill(props.theme)}
`

export const NotFoundSourceWrapper = styled.div`
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  height: 100%;
  /* not a control: no motion (its transform centers it) */
  transition: none;
`

/* ---- the chat's column: its header, who it is with, the order's state and the messages ---- */

export const ChatColumn = styled.div`
  flex: 1 1 0%;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  /* the messages and the composer take what the header, the state and the choice leave */
  > [data-doc-section='order-messages'] {
    flex: 1 1 0%;
    min-height: 0;
    height: auto;
  }
  /* a phone: the messages start closer to what is over them */
  @media (max-width: 768px) {
    > [data-doc-section='order-messages'] #chat {
      margin-top: ${props => themeSpace(props.theme, 'xs')};
    }
  }
  ${props => blockStill(props.theme)}
`
export const ChatHeader = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'md')};
  padding: ${props => themeSpace(props.theme, 'lg')};
  /* a bar the width of the chat, its shadow falls down only */
  box-shadow: ${props => themeShadow(props.theme, 'sm')};
  box-sizing: border-box;
  /* a phone: the messages are what the screen is for, so the bar is closer to its content */
  @media (max-width: 768px) {
    padding-block: ${props => themeSpace(props.theme, 'sm')};
  }
  ${props => blockStill(props.theme)}
`
/* the way back to the list: only where the list and the chat are two steps */
export const BackSlot = styled.span`
  display: inline-flex;
  @media (min-width: ${SPLIT_FROM}px) {
    display: none;
  }
`
export const ChatWho = styled.div`
  /* a name keeps a measure of its own: what does not fit (the order's button) goes to the next line */
  flex: 1 1 14ch;
  min-width: 14ch;
  h2 {
    margin: 0;
    overflow-wrap: anywhere;
    ${props => headingText(props.theme, 'h3')}
    ${props => blockStill(props.theme)}
  }
  p {
    margin: 0;
    color: ${props => themeColor(props.theme, 'text_muted')};
    overflow-wrap: anywhere;
    ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
    ${props => blockStill(props.theme)}
  }
`
/* the store and the driver, one conversation each, across the chat's width */
export const ParticipantsBar = styled.div`
  padding: ${props => themeSpace(props.theme, 'md')} ${props => themeSpace(props.theme, 'lg')} 0;
  > * { width: 100%; }
  ${props => blockStill(props.theme)}
`
export const TabUnread = styled.span`
  display: inline-flex;
  margin-inline-start: ${props => themeSpace(props.theme, 'sm')};
`
/* «Also in this order: Driver» (the context page): the way to the other person of the order */
export const AlsoRow = styled.div`
  padding: ${props => themeSpace(props.theme, 'sm')} ${props => themeSpace(props.theme, 'lg')} 0;
  @media (max-width: 768px) {
    padding-top: 0;
  }
  ${props => blockStill(props.theme)}
`

/* ---- the order's state (a strip over the messages) and the order itself (a column) ---- */

export const StatusStripBox = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'sm')};
  margin: ${props => themeSpace(props.theme, 'md')} ${props => themeSpace(props.theme, 'lg')} 0;
  padding: ${props => themeSpace(props.theme, 'md')} ${props => themeSpace(props.theme, 'lg')};
  @media (max-width: 768px) {
    margin-top: ${props => themeSpace(props.theme, 'xs')};
    padding-block: ${props => themeSpace(props.theme, 'xs')};
  }
  border: ${props => themeBorderWidth(props.theme, 'thin')} ${props => themeBorderStyle(props.theme)} ${props => themeColor(props.theme, 'border')};
  border-radius: ${props => themeRadius(props.theme, 'md')};
  background: ${props => themeColor(props.theme, 'surface_alt')};
  /* with the order's column beside the chat the strip is not needed */
  @media (min-width: ${PANEL_FROM}) {
    display: none;
  }
  ${props => blockStill(props.theme)}
`
export const StripTop = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${props => themeSpace(props.theme, 'md')};
  p { margin: 0; ${props => blockStill(props.theme)} }
  /* folded (or over): one line, the state and its time, the way to the order and the fold */
  ${({ $folded }) => $folded && css`
    flex-wrap: nowrap;
    gap: ${props => themeSpace(props.theme, 'sm')};
    > div:first-child { display: flex; align-items: baseline; gap: ${props => themeSpace(props.theme, 'sm')}; flex: 1 1 0%; min-width: 0; }
    p { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  `}
`
export const StripTime = styled.span`
  flex: none;
  color: ${props => themeColor(props.theme, 'text_muted')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
`
export const StripTitle = styled.p`
  color: ${props => themeColor(props.theme, 'text')};
  ${props => themeText(props.theme, 'body', { props: ['size', 'line', 'weight'], weight: 600 })}
`
export const StripActions = styled.div`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
`

export const OrderPanel = styled.aside`
  display: none;
  flex: 0 0 auto;
  width: min(100%, 38ch);
  min-height: 0;
  overflow-y: auto;
  box-sizing: border-box;
  padding: ${props => themeSpace(props.theme, 'lg')};
  border-inline-start: ${props => themeBorderWidth(props.theme, 'thin')} ${props => themeBorderStyle(props.theme)} ${props => themeColor(props.theme, 'border')};
  @media (min-width: ${PANEL_FROM}) {
    display: flex;
    flex-direction: column;
    gap: ${props => themeSpace(props.theme, 'lg')};
  }
  ${props => blockStill(props.theme)}
`
export const PanelHead = styled.div`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'md')};
  h2 { margin: 0; overflow-wrap: anywhere; ${props => headingText(props.theme, 'h3')} ${props => blockStill(props.theme)} }
  p { margin: 0; color: ${props => themeColor(props.theme, 'text_muted')}; ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })} ${props => blockStill(props.theme)} }
`
export const PanelItems = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'md')};
  li {
    display: flex;
    justify-content: space-between;
    gap: ${props => themeSpace(props.theme, 'md')};
    ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })}
  }
  li span:first-child { min-width: 0; overflow-wrap: anywhere; }
  li span:last-child { flex: 0 0 auto; color: ${props => themeColor(props.theme, 'text_muted')}; }
  ${props => blockStill(props.theme)}
`
export const PanelTotal = styled.p`
  display: flex;
  justify-content: space-between;
  gap: ${props => themeSpace(props.theme, 'md')};
  margin: 0;
  padding-top: ${props => themeSpace(props.theme, 'md')};
  border-top: ${props => themeBorderWidth(props.theme, 'thin')} ${props => themeBorderStyle(props.theme)} ${props => themeColor(props.theme, 'border')};
  ${props => themeText(props.theme, 'body', { props: ['size', 'line', 'weight'], weight: 700 })}
`
/* The order column's two actions: the order and ordering it again, side by side, md apart */
export const Actions = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'md')};
  ${props => blockStill(props.theme)}
`
export const PanelDriver = styled.p`
  margin: 0;
  color: ${props => themeColor(props.theme, 'text')};
  ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })}
  span { display: block; color: ${props => themeColor(props.theme, 'text_muted')}; ${props => themeText(props.theme, 'caption', { props: ['size'] })} }
`
