import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { getThemeCss, MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { motionEasing, themeMotionEnabled } from '~/utils/themeMotion'
import { themeSpace, themeText } from '~/utils/themeTokens'
import { BOTTOM_NAV_COVER, bottomBarPaddingCss, bottomBarTypingCss, bottomNavDockedRules, bottomNavRoom } from '~ui/src/components/NavigationBar/styles'
import { themeBaseSpace } from '~/utils/productCartTheme'

const aboveBar = 1006 // as the bars the checkout and the cart dock on the navigation: over it (z-index of a layer the web does not own)
const fromPhone = `${MOBILE_WEB_MAX_WIDTH}px`

// the bar's own height: a control of its button's size between the padding of every bottom bar, and the safe area below
const barHeight = (theme) => `calc(${getThemeCss(theme, 'button').sizes.md.height} + 2 * ${themeBaseSpace(theme, 'bottom_nav', 'padding_y')} + env(safe-area-inset-bottom, 0px))`

// the slide out of the way and back at the base speed and easing of the theme (reduced motion: at once); once out it
// is hidden to assistive technology, once back it is there at the same time
const slideCss = (theme) => {
  const ms = theme.values.tokens.motion.base
  const slide = `transform ${ms}ms ${motionEasing(theme)}`
  return themeMotionEnabled(theme)
    ? `@media (prefers-reduced-motion: no-preference) {
        transition: ${slide}, visibility 0s linear 0s;
        &[data-hidden='true'] { transition: ${slide}, visibility 0s linear ${ms}ms; }
      }`
    : ''
}

// A bar of the whole width at the bottom of the screen; it covers the app's navigation (BOTTOM_NAV_COVER) while it is on screen
export const Bar = styled.div.attrs(({ $hidden, $covering }) => ({ [BOTTOM_NAV_COVER]: $covering ? '' : undefined, 'data-hidden': $hidden ? 'true' : undefined }))`
  position: fixed;
  inset-inline: 0;
  bottom: 0;
  z-index: ${aboveBar};
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-height: ${({ theme }) => barHeight(theme)};
  ${({ theme }) => bottomNavDockedRules(theme)}
  ${({ theme }) => bottomBarPaddingCss(theme)}
  ${({ theme }) => slideCss(theme)}
  &[data-hidden='true'] {
    visibility: hidden;
    pointer-events: none;
    transform: translateY(100%);
  }
  ${({ theme }) => bottomBarTypingCss(theme)}

  /* a phone's bar only */
  @media (min-width: ${fromPhone}) {
    display: none;
  }
`

export const Status = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  min-width: 0;
  flex: 1 1 auto;
  color: ${({ theme }) => themeColor(theme, 'text')};
`

// one line: the bar keeps its height
export const StatusText = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  ${({ theme }) => themeText(theme, 'label')}
`

export const StatusDetail = styled.span`
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  font-weight: normal;
`

// The room under the page the bar covers: the page already leaves the navigation's (App.js), so only what the bar has more
export const Spacer = styled.div`
  height: max(0px, calc(${({ theme }) => barHeight(theme)} - ${({ theme }) => bottomNavRoom(theme)}px));

  @media (min-width: ${fromPhone}) {
    display: none;
  }
`
