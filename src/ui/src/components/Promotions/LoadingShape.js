import React from 'react'
import { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { useLanguage } from '~components/contexts/LanguageContext'
import { themeControlHeight, themeSpace } from '~/utils/themeTokens'
import { LiveRegion } from './partsStyles'

// The list while the offers load, in the shape of the final one: its value, its name and lines, its action
export const LoadingShape = ({ coupon }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const row = (key) => (
    <li key={key} style={{ listStyle: 'none', marginBottom: themeSpace(theme, 'md') }}>
      <Skeleton height={coupon ? themeControlHeight(theme, 'button', 'lg') * 2 : themeControlHeight(theme, 'button', 'lg') * 3} />
    </li>
  )
  return (
    <div aria-busy='true' data-doc-section='promotions-loading'>
      <LiveRegion role='status'>{t('PROMO_LOADING', 'Loading offers')}</LiveRegion>
      <Skeleton height={themeControlHeight(theme, 'input', 'md')} style={{ marginBottom: themeSpace(theme, 'lg') }} />
      {coupon && (
        <div aria-hidden='true' style={{ display: 'flex', gap: themeSpace(theme, 'sm'), marginBottom: themeSpace(theme, 'lg') }}>
          {[0, 1, 2].map((key) => <Skeleton key={key} width={themeControlHeight(theme, 'chip', 'md') * 3} height={themeControlHeight(theme, 'chip', 'md')} />)}
        </div>
      )}
      <ul style={{ margin: 0, padding: 0 }} aria-hidden='true'>{[0, 1, 2].map(row)}</ul>
    </div>
  )
}
