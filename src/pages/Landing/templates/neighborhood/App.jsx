import React from 'react'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { appStoreUrl, playStoreUrl, smartBanner } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Section } from './Frame'
import { AppIn, Lines, Phone, Screen, Stores, Stripe } from './styles'
import { useTrending } from './useTrending'

/**
 * `app`, the app's block: "Get our app", its line and the badges of the stores whose ids the site has (the smart banner's
 * `site.smart_banner.*`, else the project's: `smartBanner`; the same ones the page's other app section and the footer read). Beside it a
 * phone drawn with the awning's stripe and the photo of a trending dish. Without an id there is nothing to link to and the block is
 * not painted.
 */
export const NeighborhoodApp = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const { dishes } = useTrending()
  const { appleId, androidId } = smartBanner(theme, settings)
  if (!appleId && !androidId) return null

  const photo = dishes[0]?.image
  return (
    <Section name='app' tone='paper'>
      <AppIn>
        <div>
          <h2 id='landing-app-title'>{t('LANDING_GET_APP', 'Get our app')}</h2>
          <p>{t('LANDING_GET_APP_TEXT', 'Order faster and follow your order from your phone.')}</p>
          <Stores>
            {appleId && (
              <Button appearance='outline' color='neutral' size='lg' nativeButton={false} render={<a href={appStoreUrl(appleId)} rel='noopener' />} aria-label={t('LANDING_APP_STORE_LABEL', 'Download on the App Store')}>
                <Icon name='apple' />
                App Store
              </Button>
            )}
            {androidId && (
              <Button appearance='outline' color='neutral' size='lg' nativeButton={false} render={<a href={playStoreUrl(androidId)} rel='noopener' />} aria-label={t('LANDING_PLAY_STORE_LABEL', 'Get it on Google Play')}>
                <Icon name='google' />
                Google Play
              </Button>
            )}
          </Stores>
        </div>
        <Phone aria-hidden='true'>
          <Screen>
            <Stripe />
            {photo && <img src={photo} alt='' loading='lazy' decoding='async' />}
            <Lines><i /><i /><i /></Lines>
          </Screen>
        </Phone>
      </AppIn>
    </Section>
  )
}
