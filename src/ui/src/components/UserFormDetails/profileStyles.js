import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { themeBorderStyle, themeBorderWidth, themeIconSize, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { bottomNavHeight } from '~ui/src/components/NavigationBar/styles'
import { layerBackground } from '~ui/src/styles/Layer'
import { IN_OVERLAY } from '~/utils/overlay'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'

/* The account form of the profile : its fields in groups with a title (classic), or the fields of one
   row of the account sheet (record). Every value is the theme's. */

export const ProfileGroups = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  text-align: start;
`

/* the form while the project's fields load: each placeholder is a box of the size of what it stands for (a line of the
   text's own height, a control of its own), not a word on a line, which leaves the room of a descender */
export const ProfileSkeletonFrame = styled(ProfileGroups)`
  .react-loading-skeleton {
    display: block;
    line-height: inherit;
  }
`

/* a field's placeholder: the control's own height, and 44 px at least on a phone or with a coarse pointer (the touch floor of
   the base Input), so the form is as tall as the real one */
export const ControlSkeleton = styled.span`
  display: block;
  height: ${({ $height }) => $height}px;
  @media (width < ${MOBILE_WEB_MAX_WIDTH}px), (pointer: coarse) {
    /* touch-target */ min-height: 44px;
  }
`

export const ProfileGroup = styled.section`
  min-width: 0;
  & + & {
    margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
    padding-top: ${({ theme }) => themeSpace(theme, 'xl')};
    border-top: ${({ theme }) => themeBorderWidth(theme, 'thin', { fixed: true })} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')};
  }
  > h2 {
    margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')};
    overflow-wrap: anywhere;
    ${({ theme }) => themeText(theme, 'h4', { props: ['size', 'line', 'weight', 'family'] })}
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
`

/* the name's four fields: one column on a phone, two from 768 px */
export const NameGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  column-gap: ${({ theme }) => themeSpace(theme, 'lg')};
  width: 100%;
  @media (min-width: 768px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`

/* "The store will see this name" under the name's fields: a quiet note, not an alert */
export const LiveNote = styled.p`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  width: 100%;
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  overflow-wrap: anywhere;
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight', 'family'] })}
  svg {
    flex: none;
    margin-top: ${({ theme }) => themeSpace(theme, 'xxs')};
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
  b {
    color: ${({ theme }) => themeColor(theme, 'text')};
    font-weight: 700;
  }
`

/* what a label adds: (optional) or "Required to order" */
export const LabelHint = styled.i`
  margin-inline-start: ${({ theme }) => themeSpace(theme, 'xs')};
  font-style: normal;
  font-weight: 400;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ $required, theme }) => $required && css`
    font-weight: 600;
    color: ${themeColor(theme, 'warning_text')};
  `}
`

/* the saved password: its dots and the action that changes it */
export const PasswordRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'lg')};
  width: 100%;
  > span {
    letter-spacing: 0.15em;
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'body_lg', { props: ['size', 'line', 'family'] })}
  }
`

/* the form's end: Save changes (it says when there is nothing to save), Discard and what was saved */
export const FormFoot = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  width: 100%;
  margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
  padding-top: ${({ theme }) => themeSpace(theme, 'lg')};
  border-top: ${({ theme }) => themeBorderWidth(theme, 'thin', { fixed: true })} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')};

  /* on a phone the bar sticks to the bottom (above the app's bottom navigation, or at the bottom of a window) and only
     while there is something to save or to say; the form is not covered otherwise */
  @media (max-width: 768px) {
    position: sticky;
    bottom: 0;
    z-index: 10;
    background-color: ${({ theme }) => layerBackground(theme)};
    padding: ${({ theme }) => themeSpace(theme, 'sm')} 0;
    &[data-state='idle'] {
      display: none;
    }
  }
  @media (max-width: 575px) {
    bottom: ${({ theme }) => bottomNavHeight(theme)}px;
    ${IN_OVERLAY} {
      bottom: 0;
    }
  }
`

export const SavedNote = styled.p`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'success_text')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'family'], weight: 600 })}
  svg {
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
`

/* Save and Cancel of an open row of the account sheet */
export const RowActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  width: 100%;
  margin-top: ${({ theme }) => themeSpace(theme, 'sm')};
`
