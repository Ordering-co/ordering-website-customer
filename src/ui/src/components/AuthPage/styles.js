import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import {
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
import { fieldMessageCss, fieldTheme } from '~ui/src/styles/Field'
import { srOnlyCss } from '~ui/src/styles/Rules'
import { logoPlateCss } from '~ui/src/styles/Logo'

// The width from which the context panel sits beside the form (the account pages' own cut, styles/Page)
const SIDE_BY_SIDE = 769
const WIDE = `@media (width >= ${SIDE_BY_SIDE}px)`
export const phone = `@media (width < ${MOBILE_WEB_MAX_WIDTH}px)`

const hairline = (theme) => `${themeBorderWidth(theme, 'thin', { fixed: true })} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`

// Text of any script and any length: it breaks before it overflows (the layout survives +40% of text and RTL)
const wrap = css`
  min-width: 0;
  overflow-wrap: anywhere;
`

export const Page = styled.div`
  display: grid;
  min-height: 100dvh;
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body')}
  ${WIDE} {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
`

export const Main = styled.main`
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: ${({ theme }) => `${themeSpace(theme, 'lg')} ${themeSpace(theme, 'lg')} ${themeSpace(theme, 'xxxl')}`};
  ${WIDE} {
    align-items: center;
    padding: ${({ theme }) => `${themeSpace(theme, 'xxl')} ${themeSpace(theme, 'xl')} ${themeSpace(theme, 'xxxl')}`};
  }
`

export const Wrap = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  align-content: start;
  width: 100%;
  max-width: 48ch;
  min-width: 0;
  margin-inline: auto;
  ${WIDE} {
    margin-block: auto;
  }
`

export const TopBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  /* the arrow points the way back in both directions */
  .flip:dir(rtl) { transform: scaleX(-1); }
`

export const Column = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
`

export const Heading = styled.h1`
  ${({ theme }) => headingText(theme, 'h2')}
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text')};
  text-wrap: balance;
  ${wrap}
  &:focus { outline: none; }
`

export const Lede = styled.p`
  ${({ theme }) => themeText(theme, 'body')}
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${wrap}
  b { color: ${({ theme }) => themeColor(theme, 'text')}; font-weight: inherit; }
`

export const Form = styled.form`
  display: grid;
  gap: ${({ theme }) => fieldTheme(theme).gap};
  min-width: 0;
`

export const Pair = styled.div`
  display: grid;
  gap: ${({ theme }) => fieldTheme(theme).gap};
  grid-template-columns: minmax(0, 1fr);
  ${WIDE} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`

export const SplitActions = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  grid-template-columns: repeat(auto-fit, minmax(14ch, 1fr));
`

export const CenterAction = styled.div`
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'lg')};
  text-align: center;
  ${wrap}
`

export const StartAction = styled.div`
  display: flex;
  justify-content: flex-start;
  ${wrap}
`

// A field: the label above (with an action at its end), the control, the error below
export const Field = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
`

export const LabelRow = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: ${({ theme }) => `${themeSpace(theme, 'xs')} ${themeSpace(theme, 'md')}`};
  margin-bottom: ${({ theme }) => fieldTheme(theme).label_gap};
  min-width: 0;
  label { margin: 0; width: auto; ${wrap} }
`

export const FieldError = styled.p`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  ${({ theme }) => fieldMessageCss(theme, { error: true })}
  ${wrap}
  svg {
    flex-shrink: 0;
    margin-block: ${({ theme }) => themeSpace(theme, 'xxs')};
  }
`

export const Hint = styled.p`
  ${({ theme }) => fieldMessageCss(theme)}
  ${wrap}
`

// The server's or the network's answer, over the button, always with an action
export const Notice = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => `${themeSpace(theme, 'md')} ${themeSpace(theme, 'lg')}`};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'danger_subtle')};
  color: ${({ theme }) => themeColor(theme, 'danger_text')};
  ${({ theme }) => themeText(theme, 'body')}
  ${wrap}
  > svg { flex-shrink: 0; margin-block: ${({ theme }) => themeSpace(theme, 'xxs')}; }
  p { margin: 0; }
`

export const NoticeActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => `${themeSpace(theme, 'xs')} ${themeSpace(theme, 'lg')}`};
  margin-top: ${({ theme }) => themeSpace(theme, 'xs')};
`

export const Status = styled.p`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'success_text')};
  ${({ theme }) => themeText(theme, 'body')}
`

// The email already typed, with the way to change it
export const Chip = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => `${themeSpace(theme, 'xs')} ${themeSpace(theme, 'md')}`};
  border: ${({ theme }) => hairline(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  min-width: 0;
  > svg { flex-shrink: 0; color: ${({ theme }) => themeColor(theme, 'text_muted')}; }
  .value { flex: 1; ${wrap} }
`

// «First time with this email? Create an account»: a whole-width action
export const FirstTime = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  padding: ${({ theme }) => `${themeSpace(theme, 'md')} ${themeSpace(theme, 'lg')}`};
  border: ${({ theme }) => hairline(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  ${wrap}
  p { margin: 0; }
  .question { color: ${({ theme }) => themeColor(theme, 'text_muted')}; }
`

export const Separator = styled.p`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
  &::before, &::after {
    content: '';
    flex: 1;
    border-top: ${({ theme }) => hairline(theme)};
  }
`

export const Socials = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
`

// The live line of the sign-up: how the store will see the name
export const NameLine = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
  ${wrap}
  b { color: ${({ theme }) => themeColor(theme, 'text')}; font-weight: inherit; }
`

export const Requirement = styled.p`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  margin: 0;
  color: ${({ theme, $met }) => themeColor(theme, $met ? 'success_text' : 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
  svg { flex-shrink: 0; }
`

export const Checks = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  min-width: 0;
  a { color: ${({ theme }) => themeColor(theme, 'primary_text')}; }
`

export const Foot = styled.p`
  margin: 0;
  text-align: center;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body')}
  ${wrap}
`

export const Partners = styled.div`
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: ${({ theme }) => `${themeSpace(theme, 'xs')} ${themeSpace(theme, 'lg')}`};
`

export const Resend = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: ${({ theme }) => `${themeSpace(theme, 'xs')} ${themeSpace(theme, 'md')}`};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body')}
  font-variant-numeric: tabular-nums;
`

export const Done = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  justify-items: start;
  .mark {
    display: inline-flex;
    padding: ${({ theme }) => themeSpace(theme, 'md')};
    border-radius: ${({ theme }) => themeRadius(theme, 'md')};
    background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
    color: ${({ theme }) => themeColor(theme, 'primary_text')};
  }
`

export const Skeletons = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  .bar { height: ${({ theme }) => themeSize(theme, 'lg')}; border-radius: ${({ theme }) => themeRadius(theme, 'md')}; background: ${({ theme }) => themeColor(theme, 'surface_alt')}; }
`

export const SrOnly = styled.span`
  ${srOnlyCss}
`

// What a password manager reads as the account name on the password step (the email, out of sight)
export const HiddenUser = styled.span`
  ${srOnlyCss}
`

// ---- the context: the store and the order the customer comes from ----

export const Panel = styled.aside`
  position: relative;
  isolation: isolate;
  display: none;
  overflow: hidden;
  align-content: center;
  gap: ${({ theme }) => themeSpace(theme, 'xxl')};
  padding: ${({ theme }) => themeSpace(theme, 'xxxl')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme, $photo }) => themeColor(theme, $photo ? 'on_overlay' : 'text')};
  ${WIDE} {
    display: grid;
    position: sticky;
    top: 0;
    height: 100dvh;
  }
  .bg {
    position: absolute;
    inset: 0;
    z-index: -2;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .veil {
    position: absolute;
    inset: 0;
    z-index: -1;
    background: ${({ theme }) => themeColor(theme, 'overlay')};
  }
`

export const Strip = styled.div`
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  overflow: hidden;
  padding: ${({ theme }) => `${themeSpace(theme, 'md')} ${themeSpace(theme, 'lg')}`};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme, $photo }) => themeColor(theme, $photo ? 'on_overlay' : 'text')};
  ${WIDE} {
    display: none;
  }
  .bg { position: absolute; inset: 0; z-index: -2; width: 100%; height: 100%; object-fit: cover; }
  .veil { position: absolute; inset: 0; z-index: -1; background: ${({ theme }) => themeColor(theme, 'overlay')}; }
  .tx { min-width: 0; }
  .nm, .sub { margin: 0; ${wrap} }
  .nm { ${({ theme }) => themeText(theme, 'label')} }
  .sub { ${({ theme }) => themeText(theme, 'caption')} }
`

export const BrandRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
  .nm { margin: 0; ${({ theme }) => headingText(theme, 'h3')} ${wrap} }
`

export const LogoTile = styled.span`
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  width: ${({ theme, $small }) => $small ? themeSize(theme, 'lg') : themeMedia(theme, '2xs')};
  height: ${({ theme, $small }) => $small ? themeSize(theme, 'lg') : themeMedia(theme, '2xs')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  img { width: 100%; height: 100%; object-fit: contain; ${({ theme }) => logoPlateCss(theme)} }
  svg { width: ${({ theme }) => themeIconSize(theme, 'lg')}; height: ${({ theme }) => themeIconSize(theme, 'lg')}; }
`

export const Lead = styled.p`
  ${({ theme }) => headingText(theme, 'h2')}
  margin: 0;
  max-width: 22ch;
  text-wrap: balance;
  ${wrap}
`

export const Order = styled.section`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  max-width: 44ch;
  .ttl { margin: 0; ${({ theme }) => themeText(theme, 'label')} }
  ul { display: grid; gap: ${({ theme }) => themeSpace(theme, 'md')}; margin: 0; padding: 0; list-style: none; }
  li { display: flex; align-items: center; gap: ${({ theme }) => themeSpace(theme, 'md')}; min-width: 0; }
  .ph { flex-shrink: 0; overflow: hidden; width: ${({ theme }) => themeSize(theme, 'lg')}; height: ${({ theme }) => themeSize(theme, 'lg')}; border-radius: ${({ theme }) => themeRadius(theme, 'sm')}; background: ${({ theme }) => themeColor(theme, 'surface_alt')}; }
  .ph img { width: 100%; height: 100%; object-fit: cover; }
  .nm { flex: 1; ${wrap} }
  .pr { flex-shrink: 0; font-variant-numeric: tabular-nums; }
  .tot { display: flex; justify-content: space-between; gap: ${({ theme }) => themeSpace(theme, 'md')}; padding-top: ${({ theme }) => themeSpace(theme, 'md')}; border-top: ${({ theme }) => hairline(theme)}; ${({ theme }) => themeText(theme, 'label')} font-variant-numeric: tabular-nums; }
`
