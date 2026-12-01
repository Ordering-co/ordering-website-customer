import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { pageGutter, themeBorderStyle, themeBorderWidth, themeRadius, themeSize, themeSpace, themeText } from '~/utils/themeTokens'
import { APP_SHARE, COMPACT, TABLET, VISIT_SPLIT } from './theme'
import { measure } from '../shared/measure'

const rule = ({ theme }) => `${themeBorderWidth(theme, 'thin')} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`

// ---- visit us: where and when --------------------------------------------------------------
export const VisitGrid = styled.div`
  display: grid;
  grid-template-columns: ${({ $split }) => ($split ? VISIT_SPLIT : 'minmax(0, 1fr)')};
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  align-items: start;

  @media (max-width: ${TABLET}px) {
    grid-template-columns: minmax(0, 1fr);
    gap: ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

export const VisitInfo = styled.div`
  min-width: 0;
`

export const Contact = styled.div`
  margin: ${({ theme }) => themeSpace(theme, 'sm')} 0 0;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  ${({ theme }) => themeText(theme, 'body_lg')}

  h2 + & {
    margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
  }
  address {
    font-style: normal;
    max-width: ${measure(40)};
  }
  a {
    display: inline-flex;
    align-items: center;
    min-height: ${({ theme }) => themeSize(theme, 'lg')};
    color: inherit;
    font-variant-numeric: tabular-nums;
    text-underline-offset: 0.25em;
  }
  svg {
    flex: none;
    color: ${({ theme }) => themeColor(theme, 'primary_text')};
  }
`

// the week, beside the address: a panel of the page's surface (there is no map to fill that side)
export const HoursBlock = styled.div`
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
`

export const HoursHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'lg')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'md')};

  h3 {
    margin: 0;
    ${({ theme }) => themeText(theme, 'h4')}
  }
`

export const HoursList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: ${rule};
`

export const HoursRow = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-height: ${({ theme }) => themeSpace(theme, 'xxxl')};
  padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
  border-bottom: ${rule};
  font-variant-numeric: tabular-nums;
  ${({ theme }) => themeText(theme, 'body_lg', { props: ['size', 'line'] })}
  ${({ $today, theme }) => $today && `background: ${themeColor(theme, 'primary_subtle')}; ${themeText(theme, 'label', { props: ['weight'] })}`}
`

export const HoursDays = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  white-space: nowrap;
`

export const TodayTag = styled.span`
  padding: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'sm')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size'] })}
  ${({ theme }) => themeText(theme, 'label', { props: ['weight'] })}
`

export const HoursTime = styled.span`
  white-space: nowrap;
`

export const VisitActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin-top: ${({ theme }) => themeSpace(theme, 'xxl')};

  @media (max-width: ${COMPACT}px) {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
`

// ---- the app -----------------------------------------------------------------------------------------
export const AppBand = styled.section`
  box-sizing: border-box;
  padding: calc(var(--classic-space) * ${APP_SHARE}) ${({ theme }) => pageGutter(theme)}px;
  background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body')}
`

export const AppRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'xxxl')};

  p {
    margin: ${({ theme }) => themeSpace(theme, 'sm')} 0 0;
    max-width: ${measure(46)};
    ${({ theme }) => themeText(theme, 'body_lg')}
  }
`

export const Stores = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'md')};

  @media (max-width: ${COMPACT}px) {
    width: 100%;
    & > * {
      flex: 1;
    }
  }
`
