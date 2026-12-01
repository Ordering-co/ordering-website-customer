import React from 'react'
import { useTheme } from 'styled-components'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { pageFooterVisible } from '~/utils/themePages'
import { themeVisible } from '~/utils/themeVisibility'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { Footer } from '~ui/src/components/Footer'
import { useFooterNavigation } from '../chrome/Footer/useFooterNavigation'
import { Columns } from '../chrome/Footer/styles'

const useMarketplaceFooterLinks = () => {
  const { custom, navigationColumns, legalRow } = useFooterNavigation()
  if (!custom) return null
  return (
    <>
      <Columns>{navigationColumns}</Columns>
      {legalRow}
    </>
  )
}

export const MarketplaceFooterNavigation = () => useMarketplaceFooterLinks()

// On the client the same links go in the app's footer, in its usual place below the landing route.
export const MarketplaceServerFooter = () => {
  const links = useMarketplaceFooterLinks()
  const theme = useTheme()
  const { width } = useWindowSize()
  const pageFooter = pageFooterVisible(theme, 'landing', { mobile: width < MOBILE_WEB_MAX_WIDTH })
  const visible = pageFooter === null ? themeVisible(theme, 'footer') : pageFooter
  return links && visible ? <Footer isHome>{links}</Footer> : null
}
