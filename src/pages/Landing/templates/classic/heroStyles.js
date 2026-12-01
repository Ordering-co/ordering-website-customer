import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { pageGutter, themeBorderStyle, themeBorderWidth, themeRadius, themeSize, themeSpace, themeText } from '~/utils/themeTokens'
import { SkeletonBlock } from '../../sections/shared/styles'
import { classicColumn, COMPACT, PAGE_WIDTH, HERO_RATIO, HERO_MEDIA_SHARE, HERO_RATIO_PHONE, HERO_TEXT_SHARE, TABLET } from './theme'
import { measure } from '../shared/measure'

// The hero: the text in a column and the photo in a block of its own beside it, reaching the edge of the page. Two
// columns that share the content column (PAGE_WIDTH, as the header's) between the page's sides; on a phone the photo
// goes above and the text under it. The text is never over the photo.
const EDGE = ({ theme }) => `${pageGutter(theme)}px`

export const HeroRoot = styled.section`
  box-sizing: border-box;
  display: grid;
  grid-template-columns:
    minmax(${EDGE}, 1fr)
    minmax(0, calc(${PAGE_WIDTH} * ${HERO_TEXT_SHARE}))
    ${({ theme }) => themeSpace(theme, 'xxxl')}
    minmax(0, calc(${PAGE_WIDTH} * ${HERO_MEDIA_SHARE} - ${({ theme }) => themeSpace(theme, 'xxxl')}))
    minmax(0, 1fr);
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'family'] })}

  @media (max-width: ${TABLET}px) {
    grid-template-columns: ${EDGE} minmax(0, 1fr) ${({ theme }) => themeSpace(theme, 'xl')} minmax(0, 1.1fr) 0;
  }

  /* a phone: the photo above, the text under it (the text stays first in the markup) */
  @media (max-width: ${COMPACT}px) {
    display: flex;
    flex-direction: column;
  }
`

export const HeroBody = styled.div`
  grid-column: ${({ $photo }) => ($photo ? '2' : '2 / 5')};
  grid-row: 1;
  align-self: center;
  min-width: 0;
  padding-block: ${({ theme }) => themeSpace(theme, 'xxxl')};

  @media (max-width: ${COMPACT}px) {
    padding: ${({ theme }) => themeSpace(theme, 'xl')} ${EDGE} ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

// the media block's shape on a wide screen (the block reserves it before the photo arrives); a phone's is wider than tall
export const HeroMediaSlot = styled.div`
  grid-column: 4 / -1;
  grid-row: 1;
  min-width: 0;

  & > div {
    aspect-ratio: ${HERO_RATIO};
    border-radius: 0 0 0 ${({ theme }) => themeRadius(theme, 'lg')};
  }

  @media (max-width: ${COMPACT}px) {
    order: -1;
    & > div {
      aspect-ratio: ${HERO_RATIO_PHONE};
      border-radius: 0;
    }
  }
`

export const HeroTitle = styled.h1`
  margin: ${({ theme }) => themeSpace(theme, 'xl')} 0 0;
  text-wrap: balance;
  overflow-wrap: anywhere;
  ${({ theme }) => themeText(theme, 'display')}
  font-size: var(--classic-title);

  @media (max-width: ${COMPACT}px) {
    margin-top: ${({ theme }) => themeSpace(theme, 'lg')};
  }
`

export const HeroSub = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 0;
  max-width: ${measure(38)};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  text-wrap: pretty;
  ${({ theme }) => themeText(theme, 'h4', { props: ['size', 'line'] })}

  @media (max-width: ${COMPACT}px) {
    ${({ theme }) => themeText(theme, 'body_lg', { props: ['size', 'line'] })}
  }
`

export const HeroActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin-top: ${({ theme }) => themeSpace(theme, 'xxl')};

  @media (max-width: ${COMPACT}px) {
    display: grid;
    grid-template-columns: 1fr 1fr;
    margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

// The state of the store: the dot, "Open now" and what follows ("until 01:45", "opens 12:00")
export const StatusPill = styled.p`
  margin: 0;
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'sm')};
  padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
  border: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  font-variant-numeric: tabular-nums;
  ${({ theme }) => themeText(theme, 'body')}
  ${({ $quiet }) => $quiet && 'padding: 0; border: 0; background: none;'}
`

export const StatusText = styled.b`
  ${({ theme }) => themeText(theme, 'label', { props: ['weight'] })}
`

export const StatusDetail = styled.span`
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
`

export const HeroContent = styled.div`
  ${({ theme }) => classicColumn(theme)}
  padding-block: ${({ theme }) => themeSpace(theme, 'xxxl')};
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`

// loading and failing: one column, as the text will be
export const HeroPlain = styled.section`
  box-sizing: border-box;
  padding-inline: ${EDGE};
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body')}
`

export const SkeletonTitle = styled(SkeletonBlock)`
  max-width: 20ch;
  min-height: ${({ theme }) => themeSpace(theme, 'xxl')};
`

export const SkeletonLine = styled(SkeletonBlock)`
  max-width: 40ch;
`

export const SkeletonActions = styled.div`
  display: flex;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  & > * {
    width: 12ch;
    min-height: ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

// ---- the services strip -----------------------------------------------------

export const Strip = styled.section`
  box-sizing: border-box;
  padding-inline: ${EDGE};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  border-bottom: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')};
  ${({ theme }) => themeText(theme, 'body')}
`

export const StripRow = styled.div`
  ${({ theme }) => classicColumn(theme)}
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => themeSpace(theme, 'xl')};
  padding-block: ${({ theme }) => themeSpace(theme, 'lg')};
`

export const Modes = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => themeSpace(theme, 'xxxl')};

  @media (max-width: ${COMPACT}px) {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
    width: 100%;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
  }
`

export const Mode = styled.li`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};

  @media (max-width: ${COMPACT}px) {
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    text-align: center;
  }
`

export const ModeIcon = styled.span`
  display: grid;
  place-items: center;
  flex: none;
  width: ${({ theme }) => themeSpace(theme, 'xxxl')};
  aspect-ratio: 1;
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  color: ${({ theme }) => themeColor(theme, 'primary_text')};
  border: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')};
`

export const ModeText = styled.span`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};

  @media (max-width: ${COMPACT}px) {
    align-items: center;
  }
`

export const ModeName = styled.b`
  ${({ theme }) => themeText(theme, 'h4')}
`

export const ModeTime = styled.span`
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  font-variant-numeric: tabular-nums;
`

// Today's hours, a link to "Visit us" when the page has it
export const TodayHours = styled.a`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  min-height: ${({ theme }) => themeSize(theme, 'lg')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  font-variant-numeric: tabular-nums;
  ${({ theme }) => themeText(theme, 'body_lg', { props: ['size', 'line'] })}
  text-decoration: none;
  &:hover {
    text-decoration: underline;
    text-underline-offset: 0.3em;
  }
  svg {
    color: ${({ theme }) => themeColor(theme, 'primary_text')};
  }

  @media (max-width: ${COMPACT}px) {
    display: none;
  }
`

// The page's h1 while the hero has no store yet: heard, not seen
export const OffscreenTitle = styled.h1`
  position: absolute;
  inline-size: 0;
  block-size: 0;
  margin: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`
