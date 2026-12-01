import styled, { css } from 'styled-components'
import { themeColor, primaryText } from '~/utils/themeColors'
import { themeIconSize, themeRadius, themeSize, themeSpace, themeText } from '~/utils/themeTokens'
import { cardBoxCss } from '~ui/src/styles/Card'
import { dividerLineCss } from '~ui/src/styles/Divider'
import { srOnlyCss } from '~ui/src/styles/Rules'

/* The profile's account sheet (implementation notes, `record`): who the customer is for the store, what is missing to order, and
   the account as rows that are read and changed in place. Every value is the theme's. */

const text = (theme, style, extra) => themeText(theme, style, { props: ['size', 'line', 'weight', 'family'], ...extra })

export const RecordRoot = styled.div`
  width: 100%;
  min-width: 0;
  text-align: start;
`

/* ---- who the customer is ---- */
export const Identity = styled.header`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xl')};
  @media (min-width: 768px) {
    gap: ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

export const IdentityPhoto = styled.div`
  position: relative;
  flex: none;
`

/* the action column at the end of every row: "Change", a switch and a chevron end on the same line, the row's inner edge,
   and it keeps room for the longest of the short labels while the text takes the rest */
export const RowAction = styled.span`
  display: flex;
  flex: none;
  align-items: center;
  justify-content: flex-end;
  min-width: calc(${({ theme }) => themeSize(theme, 'xl')} * 1.5);
  svg {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
    /* the chevron's glyph leaves 9/24 of its box empty at each end: that room is pulled out so the arrow ends where "Change" and the switch end */
    margin-inline-end: calc(${({ theme }) => themeIconSize(theme, 'sm')} * -0.375);
  }
`

export const IdentityText = styled.div`
  flex: 1;
  min-width: 0;
  h2 {
    margin: 0;
    overflow-wrap: anywhere;
    ${({ theme }) => text(theme, 'h2')}
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
  p {
    margin: ${({ theme }) => themeSpace(theme, 'xs')} 0 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => text(theme, 'body')}
  }
`

export const IdentityMeta = styled.p`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'lg')};
  span {
    display: inline-flex;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'xs')};
    min-width: 0;
    overflow-wrap: anywhere;
  }
  svg {
    flex: none;
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
`

export const PhotoActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
  margin-top: ${({ theme }) => themeSpace(theme, 'xs')};
  small {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => text(theme, 'caption')}
  }
`

export const PhotoError = styled.p`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  color: ${({ theme }) => themeColor(theme, 'danger_text')};
  ${({ theme }) => text(theme, 'body', { weight: 500 })}
`

/* ---- what is missing to order ---- */
export const MissingStrip = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xl')};
  padding: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'lg')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  background: ${({ theme }) => themeColor(theme, 'warning_subtle')};
  color: ${({ theme }) => themeColor(theme, 'warning_text')};
  ${({ theme }) => text(theme, 'body')}
  @media (min-width: 768px) {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
  > div {
    display: flex;
    align-items: flex-start;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    min-width: 0;
    overflow-wrap: anywhere;
  }
  svg {
    flex: none;
    margin-top: ${({ theme }) => themeSpace(theme, 'xxs')};
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
  b { font-weight: 700; }
`

/* ---- the sheet: an index (a wide screen) and the sections ---- */
export const SheetBody = styled.div`
  @media (min-width: 900px) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 4fr);
    gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
    align-items: start;
  }
`

export const SheetIndex = styled.nav`
  display: none;
  @media (min-width: 900px) {
    position: sticky;
    top: ${({ theme }) => themeSpace(theme, 'md')};
    display: grid;
    gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  }
  a {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    padding: 0 ${({ theme }) => themeSpace(theme, 'md')};
    border-radius: ${({ theme }) => themeRadius(theme, 'md')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    text-decoration: none;
    ${({ theme }) => text(theme, 'body', { weight: 500 })}
    /* touch-target */
    min-height: 44px;
  }
  a:hover {
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
  a[aria-current='location'] {
    color: ${({ theme }) => primaryText(theme)};
    font-weight: 600;
  }
  svg {
    flex: none;
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
`

export const Sheet = styled.div`
  min-width: 0;
`

export const Section = styled.section`
  min-width: 0;
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xl')};
  scroll-margin-top: ${({ theme }) => themeSpace(theme, 'md')};
  > h2 {
    margin: 0 0 ${({ theme }) => themeSpace(theme, 'sm')};
    ${({ theme }) => text(theme, 'h4')}
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
`

export const Block = styled.div`
  overflow: hidden;
  ${({ theme }) => cardBoxCss(theme)}
`

/* ---- a row: its name, its value and the action that changes it ---- */
const rowBox = css`
  /* the row is as wide as its card: its padding is inside that width, not beyond it (it was clipped at the card's edge) */
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  width: 100%;
  padding: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'lg')};
  /* touch-target */
  min-height: 44px;
  & + & {
    ${({ theme }) => dividerLineCss(theme, 'item', { edge: 'top' })}
  }
`

export const Row = styled.div`
  ${rowBox}
  ${({ $open, theme }) => $open && css`
    display: block;
    background: ${themeColor(theme, 'surface_alt')};
    padding: ${themeSpace(theme, 'lg')};
  `}
`

/* a row while the project's fields load : the row's own box, with a line of the text's own height where its
   value and its action will be, not a word on a line, which leaves the room of a descender */
export const RowSkeleton = styled(Row)`
  .react-loading-skeleton {
    display: block;
    line-height: inherit;
  }
`

export const RowLink = styled.a`
  ${rowBox}
  color: ${({ theme }) => themeColor(theme, 'text')};
  text-decoration: none;
  &:hover {
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  }
`

export const RowText = styled.div`
  flex: 1;
  min-width: 0;
`

export const RowName = styled.span`
  display: block;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => text(theme, 'body')}
`

export const RowValue = styled.span`
  display: block;
  margin-top: ${({ theme }) => themeSpace(theme, 'xxs')};
  overflow-wrap: anywhere;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => text(theme, 'body_lg')}
  ${({ $missing, theme }) => $missing && css`
    display: flex;
    align-items: flex-start;
    gap: ${themeSpace(theme, 'xs')};
    color: ${themeColor(theme, 'warning_text')};
    font-weight: 600;
  `}
  svg {
    flex: none;
    margin-top: ${({ theme }) => themeSpace(theme, 'xxs')};
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
`

export const RowHint = styled.i`
  margin-inline-start: ${({ theme }) => themeSpace(theme, 'xs')};
  font-style: normal;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ $required, theme }) => $required && css`
    font-weight: 600;
    color: ${themeColor(theme, 'warning_text')};
  `}
`

export const RowFlash = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  margin-top: ${({ theme }) => themeSpace(theme, 'xs')};
  color: ${({ theme }) => themeColor(theme, 'success_text')};
  ${({ theme }) => text(theme, 'body', { weight: 600 })}
  svg {
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
`

export const RowTitle = styled.h3`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => text(theme, 'body_lg', { weight: 600 })}
`

/* the notice over an open row that holds a change when another row is asked for */
export const Unsaved = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-top: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'warning_subtle')};
  color: ${({ theme }) => themeColor(theme, 'warning_text')};
  ${({ theme }) => text(theme, 'body')}
  &:focus { outline: none; }
  &:focus-visible { outline: auto; }
  svg {
    flex: none;
    margin-top: ${({ theme }) => themeSpace(theme, 'xxs')};
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
  b { display: block; font-weight: 700; }
  div > div {
    display: flex;
    flex-wrap: wrap;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    margin-top: ${({ theme }) => themeSpace(theme, 'sm')};
  }
`

/* the notification channels: rows of the sheet inside a group, the line between rows continues from the row above it */
export const SwitchGroup = styled.div`
  ${Row} + & {
    ${({ theme }) => dividerLineCss(theme, 'item', { edge: 'top' })}
  }
`

/* the name of a switch: the row's text, a label that toggles its switch */
export const SwitchLabel = styled.label`
  display: block;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => text(theme, 'body_lg')}
`

export const PreferenceList = styled.div`
  max-height: 40dvh;
  overflow-y: auto;
`

/* ---- the language view / row ---- */
export const LanguageNote = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => text(theme, 'body_lg')}
`

export const LanguageSkeleton = styled.div`
  width: 100%;
  > span { display: block; }
`

/* the name of a row read to a screen reader after its action ("Change" + "Email") */
export const HiddenText = styled.span`
  ${srOnlyCss}
`

/* the page's title, for a screen reader: the visible title of the sheet is the customer's name */
export const HiddenTitle = styled.h1`
  ${srOnlyCss}
`

/* the text of the identity, beside the photo */
export const Fill = styled.div`
  flex: 1;
  min-width: 0;
`

export const DoneAction = styled.div`
  margin-top: ${({ theme }) => themeSpace(theme, 'md')};
`
