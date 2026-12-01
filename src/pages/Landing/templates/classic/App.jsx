import React from 'react'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { appStoreUrl, playStoreUrl, smartBanner } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { OrderWithApp } from '~ui/src/components/OrderWithApp'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Inner, Title } from './frameStyles'
import { AppBand, AppRow, Stores } from './visitStyles'

/**
 * Download of the app, a band under the page's sections. It belongs to the site, not to a store: the ids are the
 * site's app store ids (`smartBanner`, which falls back to the project's). Without any id there is nothing to link
 * to, and the section is not drawn.
 */
export const ClassicApp = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const { appleId, androidId } = smartBanner(theme, settings)
  if (!appleId && !androidId) return null

  return (
    <AppBand id='landing-app' data-landing-section='app' aria-labelledby='landing-app-title'>
      <Inner>
        <AppRow>
          <div>
            <Title id='landing-app-title'>{t('LANDING_GET_APP', 'Get our app')}</Title>
            <p>{t('LANDING_GET_APP_TEXT', 'Order faster and follow your order from your phone.')}</p>
          </div>
          <Stores>
            <OrderWithApp size='lg' />
            {appleId && (
              <Button size='lg' appearance='outline' color='neutral' nativeButton={false} render={<a href={appStoreUrl(appleId)} rel='noopener' />} aria-label={t('LANDING_APP_STORE_LABEL', 'Download on the App Store')}>
                <Icon name='apple' />
                App Store
              </Button>
            )}
            {androidId && (
              <Button size='lg' appearance='outline' color='neutral' nativeButton={false} render={<a href={playStoreUrl(androidId)} rel='noopener' />} aria-label={t('LANDING_PLAY_STORE_LABEL', 'Get it on Google Play')}>
                <Icon name='google' />
                Google Play
              </Button>
            )}
          </Stores>
        </AppRow>
      </Inner>
    </AppBand>
  )
}
