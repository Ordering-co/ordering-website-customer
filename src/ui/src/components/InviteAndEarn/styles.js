import React from 'react'
import styled, { css } from 'styled-components'
import { themeColor, withAlpha } from '~/utils/themeColors'
import {
  headingText,
  themeBorderStyle,
  themeBorderWidth,
  themeControlHeight,
  themeIconSize,
  themeOpacity,
  themePart,
  themeRadius,
  themeShadow,
  themeSize,
  themeSpace,
  themeText
} from '~/utils/themeTokens'
import { focusRingCss } from '~ui/src/styles/Focus'
import { stateMotionCss } from '~/utils/themeMotion'
import { ACCOUNT_PAGE, pageContainerRules } from '~ui/src/styles/Page'

import { Button as PieceButton } from '~ui/src/design-system/components/Button'

const asButton = (Face) => {
  const Control = ({ children, ...props }) => {
    const face = {}
    const button = {}
    Object.entries(props).forEach(([key, value]) => {
      if (key.startsWith('$')) face[key] = value
      else button[key] = value
    })
    return (
      <PieceButton appearance='plain' cta={false} {...button}>
        <Face {...face}>{children}</Face>
      </PieceButton>
    )
  }
  return Control
}

const line = (theme) => themeColor(theme, 'text')
const quiet = (theme) => themeColor(theme, 'text_muted')
const edge = (theme) => themeColor(theme, 'border')

const hairline = css`
  border-width: ${props => themeBorderWidth(props.theme, 'thin', { fixed: true })};
  border-style: ${props => themeBorderStyle(props.theme)};
  border-color: ${props => edge(props.theme)};
`

const surfaceCard = css`
  ${props => themePart(props.theme, 'card', {
    background: 'base.background',
    border: 'base.border',
    'border-radius': 'base.radius',
    'box-shadow': 'base.shadow'
  })}
  box-sizing: border-box;
`

const body = css`
  margin: 0;
  color: ${props => line(props.theme)};
  ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })}
`

const caption = css`
  margin: 0;
  color: ${props => quiet(props.theme)};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
`

const iconBox = css`
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: ${props => themeSize(props.theme, 'sm')};
  height: ${props => themeSize(props.theme, 'sm')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  background: ${props => themeColor(props.theme, 'primary_subtle')};
  color: ${props => themeColor(props.theme, 'primary')};

  svg {
    width: ${props => themeIconSize(props.theme, 'sm')};
    height: ${props => themeIconSize(props.theme, 'sm')};
  }
`

const pressable = css`
  cursor: pointer;
  ${props => stateMotionCss(props.theme, 'button')}

  &:focus {
    outline: none;
  }

  &:focus-visible {
    ${props => focusRingCss(props.theme)}
  }

  &:disabled {
    cursor: default;
    opacity: ${props => themeOpacity(props.theme, 'disabled')};
  }
`

export const Container = styled.div`
  ${props => pageContainerRules(props.theme, ACCOUNT_PAGE)}
`

export const Notice = styled.p`
  ${body}
  margin-bottom: ${props => themeSpace(props.theme, 'md')};
  color: ${props => themeColor(props.theme, 'danger_text')};
`

export const Hero = styled.section`
  ${surfaceCard}
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'md')};
  margin-bottom: ${props => themeSpace(props.theme, 'lg')};
  padding: ${props => themeSpace(props.theme, 'lg')};
`

export const HeroTop = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${props => themeSpace(props.theme, 'sm')};

  @media (min-width: 768px) {
    flex-direction: row;
    align-items: flex-start;
    justify-content: space-between;
    gap: ${props => themeSpace(props.theme, 'md')};
  }
`

export const Headline = styled.h1`
  margin: 0;
  min-width: 0;
  max-width: 16em;
  color: ${props => line(props.theme)};
  ${props => headingText(props.theme, 'h2')}
`

export const Amount = styled.span`
  color: ${props => themeColor(props.theme, 'primary')};
`

export const ProgramTerms = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'xxs')};
  ${caption}
`

const InviteBadgeFace = styled.span`
  ${pressable}
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'xs')};
  max-width: 100%;
  margin: 0;
  padding: ${props => themeSpace(props.theme, 'xs')} ${props => themeSpace(props.theme, 'md')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  ${hairline}
  border-color: ${props => props.$locked ? themeColor(props.theme, 'primary') : edge(props.theme)};
  background: ${props => props.$locked ? themeColor(props.theme, 'primary_subtle') : themeColor(props.theme, 'surface')};
  color: ${props => props.$locked ? themeColor(props.theme, 'primary_text') : line(props.theme)};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line', 'weight'] })}
  white-space: nowrap;

  svg {
    flex: none;
    width: ${props => themeIconSize(props.theme, 'sm')};
    height: ${props => themeIconSize(props.theme, 'sm')};
  }
`
export const InviteBadge = asButton(InviteBadgeFace)

export const Steps = styled.ol`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${props => themeSpace(props.theme, 'xs')};
  margin: 0;
  padding: 0;
  list-style: none;

  @media (min-width: 768px) {
    flex-direction: row;
    flex-wrap: wrap;
  }
`

export const Step = styled.li`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'xs')};
  margin: 0;
  padding: ${props => themeSpace(props.theme, 'xs')} ${props => themeSpace(props.theme, 'sm')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'surface_alt')};
  color: ${props => line(props.theme)};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
`

export const StepIndex = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: ${props => themeIconSize(props.theme, 'md')};
  height: ${props => themeIconSize(props.theme, 'md')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'primary')};
  color: ${props => themeColor(props.theme, 'on_primary')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'weight'] })}
`

export const Grid = styled.div`
  display: grid;
  align-items: flex-start;
  grid-template-columns: 1fr;
  gap: ${props => themeSpace(props.theme, 'lg')};

  @media (min-width: 1024px) {
    grid-template-columns: 5fr 7fr;
  }
`

export const Card = styled.section`
  ${surfaceCard}
  position: relative;
  display: flex;
  flex-direction: column;
  align-self: start;
  padding: ${props => themeSpace(props.theme, 'lg')};

  @media (min-width: 1024px) {
    position: sticky;
    top: ${props => themeSpace(props.theme, 'lg')};
    z-index: 1;
  }
`

export const CardTitle = styled.h2`
  margin: 0 0 ${props => themeSpace(props.theme, 'md')};
  color: ${props => line(props.theme)};
  ${props => headingText(props.theme, 'h4')}
`

export const ShareFrame = styled.div`
  position: relative;
  ${props => props.$locked && css`
    min-height: calc(${themeSize(props.theme, 'xl')} * 4);
  `}
`

export const ShareBody = styled.div`
  ${props => props.$locked && css`
    filter: blur(${themeSpace(props.theme, 'xxs')});
    opacity: ${themeOpacity(props.theme, 'disabled')};
    pointer-events: none;
    user-select: none;
  `}
`

export const LockOverlay = styled.div`
  position: absolute;
  z-index: 2;
  inset: ${props => themeSpace(props.theme, 'lg')};
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
  padding: ${props => themeSpace(props.theme, 'lg')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  border-width: ${props => themeBorderWidth(props.theme, 'thin', { fixed: true })};
  border-style: ${props => themeBorderStyle(props.theme)};
  border-color: ${props => edge(props.theme)};
  background: ${props => withAlpha(themeColor(props.theme, 'surface'), Number(themeOpacity(props.theme, 'pressed')), themeColor(props.theme, 'surface'))};
  text-align: center;
`

export const LockMark = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: ${props => themeSize(props.theme, 'md')};
  height: ${props => themeSize(props.theme, 'md')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'primary_subtle')};
  color: ${props => themeColor(props.theme, 'primary')};

  svg {
    width: ${props => themeIconSize(props.theme, 'sm')};
    height: ${props => themeIconSize(props.theme, 'sm')};
  }
`

export const LockTitle = styled.p`
  ${body}
  ${props => themeText(props.theme, 'body', { weight: 700, props: ['size', 'line', 'weight'] })}
`

export const LockText = styled.p`
  ${caption}
  max-width: 28em;
`

export const ProgressTrack = styled.div`
  flex: none;
  align-self: stretch;
  height: ${props => themeSpace(props.theme, 'sm')};
  min-height: ${props => themeSpace(props.theme, 'sm')};
  margin: ${props => themeSpace(props.theme, 'xs')} 0;
  overflow: hidden;
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'border')};
`

export const ProgressFill = styled.div`
  height: 100%;
  width: ${props => props.$percent}%;
  border-radius: inherit;
  background: ${props => themeColor(props.theme, 'primary')};
`

const TextButtonFace = styled.span`
  ${pressable}
  margin-top: ${props => themeSpace(props.theme, 'xxs')};
  padding: ${props => themeSpace(props.theme, 'xs')} ${props => themeSpace(props.theme, 'sm')};
  border: 0;
  border-radius: ${props => themeRadius(props.theme, 'md')};
  background: ${props => themeColor(props.theme, 'primary_subtle')};
  color: ${props => themeColor(props.theme, 'primary_text')};
  ${props => themeText(props.theme, 'caption', { weight: 700, props: ['size', 'line', 'weight'] })}
`
export const TextButton = asButton(TextButtonFace)

export const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'lg')};
`

export const FieldLabel = styled.p`
  ${caption}
  margin-bottom: ${props => themeSpace(props.theme, 'xs')};
  ${props => themeText(props.theme, 'caption', { weight: 700, props: ['size', 'line', 'weight', 'transform', 'letter_spacing'] })}
`

export const Ticket = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${props => themeSpace(props.theme, 'sm')};
  padding: ${props => themeSpace(props.theme, 'sm')} ${props => themeSpace(props.theme, 'md')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  border-width: ${props => themeBorderWidth(props.theme, 'thick')};
  border-style: ${props => themeBorderStyle(props.theme)};
  border-color: ${props => themeColor(props.theme, 'primary')};
  background: ${props => themeColor(props.theme, 'primary_subtle')};
  cursor: pointer;
`

export const Code = styled.span`
  min-width: 0;
  color: ${props => line(props.theme)};
  ${props => headingText(props.theme, 'h4')}
`

export const LinkBox = styled.div`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'xs')};
  box-sizing: border-box;
  width: 100%;
  min-height: ${props => themeControlHeight(props.theme, 'input', 'lg')};
  padding: ${props => themeSpace(props.theme, 'sm')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  ${hairline}
  background: ${props => themeColor(props.theme, 'surface_alt')};
  color: ${props => quiet(props.theme)};

  svg {
    flex: none;
    width: ${props => themeIconSize(props.theme, 'sm')};
    height: ${props => themeIconSize(props.theme, 'sm')};
  }
`

export const LinkField = styled.span`
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: transparent;
  border: 0;
  color: ${props => line(props.theme)};
  ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })}
`

export const ButtonGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: ${props => themeSpace(props.theme, 'sm')};
  margin-top: ${props => themeSpace(props.theme, 'sm')};
`

export const ButtonCell = styled.div`
  display: flex;
  min-width: 0;

  > * {
    flex: 1 1 auto;
  }
`

const ActionButtonFace = styled.span`
  ${pressable}
  display: inline-flex;
  box-sizing: border-box;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: ${props => themeSpace(props.theme, 'xs')};
  width: ${props => props.$block ? '100%' : 'auto'};
  min-height: ${props => themeControlHeight(props.theme, 'button', props.$block ? 'md' : 'sm')};
  padding: ${props => themeSpace(props.theme, 'xs')} ${props => themeSpace(props.theme, 'sm')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  border-width: ${props => themeBorderWidth(props.theme, 'thin')};
  border-style: ${props => themeBorderStyle(props.theme)};
  border-color: ${props => props.$copied
    ? themeColor(props.theme, 'success')
    : props.$quiet
      ? edge(props.theme)
      : themeColor(props.theme, 'primary')};
  background: ${props => {
    if (props.$copied) return themeColor(props.theme, 'success')
    if (props.$quiet) return 'transparent'
    return themeColor(props.theme, 'primary')
  }};
  color: ${props => props.$copied || !props.$quiet
    ? themeColor(props.theme, 'on_primary')
    : line(props.theme)};
  ${props => themeText(props.theme, 'label', { weight: 700, props: ['size', 'line', 'weight'] })}

  svg {
    width: ${props => themeIconSize(props.theme, 'sm')};
    height: ${props => themeIconSize(props.theme, 'sm')};
  }
`
export const ActionButton = asButton(ActionButtonFace)

export const Activity = styled.section`
  ${surfaceCard}
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 0;
`

export const Tabs = styled.div`
  display: flex;
  flex: none;
  gap: ${props => themeSpace(props.theme, 'xs')};
  padding: ${props => themeSpace(props.theme, 'sm')};
  border-bottom-width: ${props => themeBorderWidth(props.theme, 'thin', { fixed: true })};
  border-bottom-style: ${props => themeBorderStyle(props.theme)};
  border-bottom-color: ${props => edge(props.theme)};
  overflow-x: auto;
`

const TabFace = styled.span`
  ${pressable}
  flex: none;
  min-height: ${props => themeControlHeight(props.theme, 'button', 'sm')};
  padding: ${props => themeSpace(props.theme, 'sm')} ${props => themeSpace(props.theme, 'md')};
  border: 0;
  border-radius: ${props => themeRadius(props.theme, 'md')};
  background: ${props => props.$active ? themeColor(props.theme, 'primary_subtle') : 'transparent'};
  color: ${props => props.$active ? themeColor(props.theme, 'primary_text') : quiet(props.theme)};
  ${props => themeText(props.theme, 'caption', { weight: props.$active ? 700 : 600, props: ['size', 'line', 'weight'] })}
`
export const Tab = asButton(TabFace)

export const Panel = styled.div`
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'sm')};
  min-height: 0;
  padding: ${props => themeSpace(props.theme, 'lg')};
  overflow-y: auto;
`

export const ApplyBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${props => themeSpace(props.theme, 'sm')};
  padding: ${props => themeSpace(props.theme, 'sm')} ${props => themeSpace(props.theme, 'md')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  ${hairline}
  background: ${props => themeColor(props.theme, 'surface_alt')};
  color: ${props => line(props.theme)};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
`

export const ApplyLead = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'xs')};
  min-width: 0;

  svg {
    flex: none;
    width: ${props => themeIconSize(props.theme, 'sm')};
    height: ${props => themeIconSize(props.theme, 'sm')};
    color: ${props => themeColor(props.theme, 'primary')};
  }
`

export const TitleLine = styled.div`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'xs')};
  min-width: 0;
`

const InfoTriggerFace = styled.span`
  ${pressable}
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'xxs')};
  padding: 0;
  border: 0;
  background: transparent;
  color: ${props => themeColor(props.theme, 'primary_text')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line', 'weight'] })}

  svg {
    width: ${props => themeIconSize(props.theme, 'sm')};
    height: ${props => themeIconSize(props.theme, 'sm')};
  }

  &:hover {
    color: ${props => themeColor(props.theme, 'primary')};
  }
`
export const InfoTrigger = asButton(InfoTriggerFace)

export const ModalBackdrop = styled.div`
  position: fixed;
  z-index: 80;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: ${props => themeSpace(props.theme, 'md')};
  background: ${props => themeColor(props.theme, 'overlay')};
`

export const ModalSheet = styled.div`
  ${surfaceCard}
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: ${props => props.$wide
    ? `calc(${themeSize(props.theme, 'xl')} * 10 + ${themeSpace(props.theme, 'lg')})`
    : `calc(${themeSize(props.theme, 'xl')} * 8)`};
  max-height: 100%;
  overflow: hidden;
  box-shadow: ${props => themeShadow(props.theme, 'lg')};
`

export const ModalHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${props => themeSpace(props.theme, 'sm')};
  padding: ${props => themeSpace(props.theme, 'lg')};
  border-bottom-width: ${props => themeBorderWidth(props.theme, 'thin', { fixed: true })};
  border-bottom-style: ${props => themeBorderStyle(props.theme)};
  border-bottom-color: ${props => edge(props.theme)};
`

export const ModalHeading = styled.div`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
  min-width: 0;
`

export const ModalTitle = styled.h2`
  margin: 0;
  color: ${props => line(props.theme)};
  ${props => headingText(props.theme, 'h4')}
`

const ModalCloseFace = styled.span`
  ${pressable}
  ${iconBox}
  border: 0;
  background: transparent;
  color: ${props => quiet(props.theme)};
`
export const ModalClose = asButton(ModalCloseFace)

export const ModalBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'sm')};
  padding: ${props => themeSpace(props.theme, 'lg')};
  overflow-y: auto;
`

export const KindCard = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${props => themeSpace(props.theme, 'sm')};
  padding: ${props => themeSpace(props.theme, 'md')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  ${hairline}
`

export const KindCopy = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'xxs')};
  min-width: 0;
`

export const KindTitleRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'xs')};
`

export const KindTitle = styled.p`
  ${body}
  ${props => themeText(props.theme, 'body', { weight: 700, props: ['size', 'line', 'weight'] })}
`

export const KindBadge = styled.span`
  padding: ${props => themeSpace(props.theme, 'xxs')} ${props => themeSpace(props.theme, 'xs')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'warning_subtle')};
  color: ${props => themeColor(props.theme, 'warning_text')};
  ${props => themeText(props.theme, 'caption', { weight: 700, props: ['size', 'line', 'weight'] })}
`

export const KindText = styled.p`
  ${caption}
`

export const SummaryBox = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'sm')};
  padding: ${props => themeSpace(props.theme, 'md')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  ${hairline}
  background: ${props => themeColor(props.theme, 'surface_alt')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
`

export const SummaryRow = styled.p`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'xxs')};
  margin: 0;
  color: ${props => line(props.theme)};
`

export const SummaryLabel = styled.span`
  color: ${props => quiet(props.theme)};
  ${props => themeText(props.theme, 'caption', { weight: 600, props: ['weight'] })}
`

export const RedeemBox = styled.p`
  ${caption}
  padding: ${props => themeSpace(props.theme, 'md')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  ${hairline}
  background: ${props => themeColor(props.theme, 'surface_alt')};
`

export const ModalFoot = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${props => themeSpace(props.theme, 'xs')};
  padding: ${props => themeSpace(props.theme, 'md')} ${props => themeSpace(props.theme, 'lg')};
  border-top-width: ${props => themeBorderWidth(props.theme, 'thin')};
  border-top-style: ${props => themeBorderStyle(props.theme)};
  border-top-color: ${props => edge(props.theme)};
  background: ${props => themeColor(props.theme, 'surface_alt')};
`

const GotItButtonFace = styled.span`
  ${pressable}
  padding: ${props => themeSpace(props.theme, 'xs')} ${props => themeSpace(props.theme, 'md')};
  border: 0;
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  background: ${props => themeColor(props.theme, 'primary')};
  color: ${props => themeColor(props.theme, 'on_primary')};
  ${props => themeText(props.theme, 'caption', { weight: 700, props: ['size', 'line', 'weight'] })}
`
export const GotItButton = asButton(GotItButtonFace)

const CloseButtonFace = styled.span`
  ${pressable}
  padding: ${props => themeSpace(props.theme, 'xs')} ${props => themeSpace(props.theme, 'sm')};
  border-radius: ${props => themeRadius(props.theme, 'md')};
  ${hairline}
  background: transparent;
  color: ${props => line(props.theme)};
  ${props => themeText(props.theme, 'caption', { weight: 700, props: ['size', 'line', 'weight'] })}
`
export const CloseButton = asButton(CloseButtonFace)

export const Empty = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'xs')};
  padding: ${props => themeSpace(props.theme, 'xl')} ${props => themeSpace(props.theme, 'sm')};
  text-align: center;
`

export const EmptyTitle = styled.p`
  ${body}
  margin-top: ${props => themeSpace(props.theme, 'xs')};
  ${props => themeText(props.theme, 'body', { weight: 700, props: ['size', 'line', 'weight'] })}
`

export const EmptyText = styled.p`
  ${caption}
  max-width: 36em;
`

export const Rows = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'xs')};
  margin: 0;
  padding: 0;
  list-style: none;
`

export const RewardCard = styled.li`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${props => themeSpace(props.theme, 'md')};
  box-sizing: border-box;
  width: 100%;
  padding: ${props => themeSpace(props.theme, 'md')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  ${hairline}
  background: ${props => themeColor(props.theme, 'surface')};
  opacity: ${props => props.$dim === 'muted' || props.$dim === 'expired' || props.$dim === 'used' ? themeOpacity(props.theme, 'disabled') : 1};
`

export const RewardLead = styled.div`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
  min-width: 0;
  flex: 1 1 auto;
`

export const TypeMark = styled.span`
  ${iconBox}
`

export const StoreName = styled.strong`
  color: ${props => line(props.theme)};
  font-weight: 700;
`

export const RowMain = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'xxs')};
  min-width: 0;
`

export const RowTitle = styled.p`
  ${body}
  ${props => themeText(props.theme, 'body', { weight: 700, props: ['size', 'line', 'weight'] })}
`

export const RowMeta = styled.p`
  ${caption}
  white-space: ${props => props.$nowrap ? 'nowrap' : 'normal'};
`

export const Expiry = styled.span`
  white-space: nowrap;
`

const CouponCodeButtonFace = styled.span`
  ${pressable}
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'xs')};
  margin-left: auto;
  padding: ${props => themeSpace(props.theme, 'xs')} ${props => themeSpace(props.theme, 'sm')};
  border-radius: ${props => themeRadius(props.theme, 'md')};
  border-width: ${props => themeBorderWidth(props.theme, 'thin', { fixed: true })};
  border-style: dashed;
  border-color: ${props => props.$copied ? themeColor(props.theme, 'success') : themeColor(props.theme, 'primary')};
  background: ${props => props.$copied ? themeColor(props.theme, 'success_subtle') : themeColor(props.theme, 'surface')};
  color: ${props => props.$copied ? themeColor(props.theme, 'success_text') : themeColor(props.theme, 'primary_text')};
  ${props => themeText(props.theme, 'caption', { weight: 700, props: ['size', 'line', 'weight'] })}

  svg {
    width: ${props => themeIconSize(props.theme, 'sm')};
    height: ${props => themeIconSize(props.theme, 'sm')};
  }
`
export const CouponCodeButton = asButton(CouponCodeButtonFace)

const OrderNowButtonFace = styled.span`
  ${pressable}
  flex: none;
  margin-left: auto;
  padding: ${props => themeSpace(props.theme, 'xs')} ${props => themeSpace(props.theme, 'sm')};
  border: 0;
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'primary')};
  color: ${props => themeColor(props.theme, 'on_primary')};
  ${props => themeText(props.theme, 'caption', { weight: 700, props: ['size', 'line', 'weight'] })}
`
export const OrderNowButton = asButton(OrderNowButtonFace)

export const StatusBadge = styled.span`
  flex: none;
  margin-left: auto;
  padding: ${props => themeSpace(props.theme, 'xxs')} ${props => themeSpace(props.theme, 'xs')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  ${hairline}
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line', 'weight'] })}
  background: ${props => {
    if (props.$tone === 'used' || props.$tone === 'expired') return themeColor(props.theme, 'surface_alt')
    if (props.$tone === 'waiting' || props.$tone === 'coupon') return themeColor(props.theme, 'warning_subtle')
    return themeColor(props.theme, 'success_subtle')
  }};
  border-color: ${props => {
    if (props.$tone === 'used' || props.$tone === 'expired') return themeColor(props.theme, 'border')
    if (props.$tone === 'waiting' || props.$tone === 'coupon') return themeColor(props.theme, 'warning')
    return themeColor(props.theme, 'success')
  }};
  color: ${props => {
    if (props.$tone === 'used' || props.$tone === 'expired') return quiet(props.theme)
    if (props.$tone === 'waiting' || props.$tone === 'coupon') return themeColor(props.theme, 'warning_text')
    return themeColor(props.theme, 'success_text')
  }};
`

export const PrivacyNote = styled.p`
  ${caption}
`

export const FriendGrid = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'sm')};
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
`

export const FriendCard = styled.li`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${props => themeSpace(props.theme, 'sm')};
  padding: ${props => themeSpace(props.theme, 'sm')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  ${hairline}
`

export const FriendIdentity = styled.div`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
  min-width: 0;
`

export const Initials = styled.span`
  ${props => themeText(props.theme, 'caption', { weight: 700, props: ['size', 'weight'] })}
`

export const SoftIcon = styled.span`
  ${iconBox}
  border-radius: ${props => themeRadius(props.theme, 'full')};
`

export const Conditions = styled.div`
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: ${props => themeSpace(props.theme, 'xs')};
  padding: ${props => themeSpace(props.theme, 'sm')} 0 0;
  border: 0;
  border-top-width: ${props => themeBorderWidth(props.theme, 'thin', { fixed: true })};
  border-top-style: ${props => themeBorderStyle(props.theme)};
  border-top-color: ${props => edge(props.theme)};
  background: transparent;
  ${caption}

  p {
    margin: 0;
  }
`

const times = (length, count) => `calc(${length} * ${count})`
const plus = (...lengths) => `calc(${lengths.join(' + ')})`

/* Loading bars at the same size as before, built from the theme's lengths. */
export const bone = {
  heroTitleW: (theme) => times(themeSize(theme, 'xl'), 5),
  heroTitleH: (theme) => plus(themeSize(theme, 'sm'), themeSpace(theme, 'xxs')),
  badgeW: (theme) => plus(times(themeSize(theme, 'xl'), 2), themeSpace(theme, 'xl'), themeSpace(theme, 'md')),
  badgeH: (theme) => plus(themeSpace(theme, 'xl'), themeSpace(theme, 'xs')),
  stepAW: (theme) => times(themeSize(theme, 'xl'), 3),
  stepBW: (theme) => plus(times(themeSize(theme, 'xl'), 4), themeSpace(theme, 'xl')),
  stepCW: (theme) => plus(times(themeSize(theme, 'lg'), 4), themeSpace(theme, 'xs')),
  stepH: (theme) => plus(themeSize(theme, 'sm'), themeSpace(theme, 'xxs')),
  labelW: (theme) => plus(themeSize(theme, 'lg'), themeSize(theme, 'md')),
  labelH: (theme) => themeSpace(theme, 'md'),
  amountH: (theme) => plus(themeSize(theme, 'lg'), themeSpace(theme, 'lg')),
  shortW: (theme) => plus(themeSize(theme, 'lg'), themeSpace(theme, 'xl')),
  controlH: (theme) => themeSize(theme, 'md'),
  tabAW: (theme) => plus(times(themeSize(theme, 'xl'), 2), themeSpace(theme, 'xl'), themeSpace(theme, 'md')),
  tabBW: (theme) => plus(times(themeSize(theme, 'xl'), 2), themeSpace(theme, 'xl')),
  tabCW: (theme) => plus(times(themeSize(theme, 'xl'), 2), themeSpace(theme, 'lg')),
  tabH: (theme) => plus(themeSize(theme, 'sm'), themeSpace(theme, 'xs')),
  rowH: (theme) => plus(themeSize(theme, 'lg'), themeSize(theme, 'md')),
  rowShortH: (theme) => plus(themeSize(theme, 'lg'), themeSpace(theme, 'xs'))
}

const lengthOf = (value, theme, fallback) => typeof value === 'function' ? value(theme) : (value || fallback)

export const Bone = styled.div`
  width: ${props => lengthOf(props.$w, props.theme, '100%')};
  min-height: ${props => lengthOf(props.$h, props.theme, themeSpace(props.theme, 'lg'))};
  border-radius: ${props => themeRadius(props.theme, props.$pill ? 'full' : 'md')};
  background: ${props => themeColor(props.theme, 'border')};
`

export const BoneRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${props => themeSpace(props.theme, 'sm')};
`

export const BonusCard = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${props => themeSpace(props.theme, 'sm')};
  padding: ${props => themeSpace(props.theme, 'md')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  ${hairline}
  border-color: ${props => themeColor(props.theme, 'border_strong')};
  background: ${props => themeColor(props.theme, 'surface_alt')};
  ${caption}
`

export const Stats = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: ${props => themeSpace(props.theme, 'sm')};
`

export const StatCard = styled.div`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
  min-width: 0;
  padding: ${props => themeSpace(props.theme, 'md')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  ${hairline}
  border-color: ${props => themeColor(props.theme, 'border_strong')};
  background: ${props => themeColor(props.theme, 'surface_alt')};
`

export const StatIcon = styled.span`
  ${iconBox}
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'surface')};
`

export const StatLabel = styled.p`
  ${caption}
`

export const StatValue = styled.p`
  ${body}
  ${props => headingText(props.theme, 'h4')}
`

export const Ladder = styled.ol`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'xs')};
  margin: ${props => themeSpace(props.theme, 'md')} 0 0;
  padding: 0;
  list-style: none;
`

export const TierRow = styled.li`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${props => themeSpace(props.theme, 'sm')};
  padding: ${props => themeSpace(props.theme, 'md')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  border-width: ${props => themeBorderWidth(props.theme, props.$next ? 'thick' : 'thin', { fixed: true })};
  border-style: ${props => themeBorderStyle(props.theme)};
  border-color: ${props => props.$next ? themeColor(props.theme, 'primary') : themeColor(props.theme, 'border_strong')};
  background: ${props => props.$next ? themeColor(props.theme, 'primary_subtle') : themeColor(props.theme, 'surface')};
  color: ${props => props.$future ? quiet(props.theme) : line(props.theme)};
`

export const StepIcon = styled.span`
  ${iconBox}
  width: ${props => themeIconSize(props.theme, 'lg')};
  height: ${props => themeIconSize(props.theme, 'lg')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => props.$tone === 'done'
    ? themeColor(props.theme, 'success_subtle')
    : props.$tone === 'next'
      ? themeColor(props.theme, 'primary_subtle')
      : themeColor(props.theme, 'surface_alt')};
  color: ${props => props.$tone === 'done'
    ? themeColor(props.theme, 'success_text')
    : props.$tone === 'next'
      ? themeColor(props.theme, 'primary')
      : themeColor(props.theme, 'text_disabled')};
`

export const StepMain = styled.div`
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'xxs')};
  min-width: 0;
`

export const StepTitle = styled.p`
  ${body}
  ${props => themeText(props.theme, 'body', { weight: 700, props: ['size', 'line', 'weight'] })}
`

export const StepSub = styled.p`
  ${caption}
`

export const MiniTrack = styled.span`
  display: block;
  height: ${props => themeSpace(props.theme, 'sm')};
  margin-top: ${props => themeSpace(props.theme, 'xs')};
  overflow: hidden;
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'border')};
`

export const StepPill = styled.span`
  flex: none;
  padding: ${props => themeSpace(props.theme, 'xs')} ${props => themeSpace(props.theme, 'sm')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  border-width: ${props => themeBorderWidth(props.theme, 'thin', { fixed: true })};
  border-style: ${props => themeBorderStyle(props.theme)};
  border-color: ${props => props.$tone === 'done'
    ? themeColor(props.theme, 'success')
    : props.$tone === 'next'
      ? themeColor(props.theme, 'primary')
      : themeColor(props.theme, 'border_strong')};
  background: ${props => props.$tone === 'done'
    ? themeColor(props.theme, 'success_subtle')
    : props.$tone === 'next'
      ? themeColor(props.theme, 'primary_subtle')
      : themeColor(props.theme, 'surface_alt')};
  color: ${props => props.$tone === 'done'
    ? themeColor(props.theme, 'success_text')
    : props.$tone === 'next'
      ? themeColor(props.theme, 'primary_text')
      : quiet(props.theme)};
  ${props => themeText(props.theme, 'caption', { weight: 700, props: ['size', 'line', 'weight'] })}
  white-space: nowrap;
`

export const TiersHint = styled.p`
  ${caption}
  margin-bottom: ${props => themeSpace(props.theme, 'md')};
`

export const VisuallyHidden = styled.span`
  position: absolute;
  width: ${props => themeSpace(props.theme, 'none')};
  height: ${props => themeSpace(props.theme, 'none')};
  overflow: hidden;
  clip-path: inset(50%);
`
