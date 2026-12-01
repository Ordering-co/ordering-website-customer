import React, { useEffect, useState } from 'react'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { smartBanner } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { APP_PATH } from '~ui/src/components/PageSections/appPath'
import { Button } from '~ui/src/design-system/components/Button'
import { useBrand } from '../../sections/FranchiseHome'
import { useMainRead } from '../editorial/Frame'
import { Section } from '../neighborhood/Frame'
import { useCoupons } from '../shared/useCoupons'
import { AppPanel, Lines, Phone, Qr, Scan, Screen, ScreenBar, Tile } from './styles'
import { leadDishOf } from './text'

// The QR of the site's own door to the app stores (`/app`, which the Worker answers for any site with an app id). The library is read
// after the page is up (its own chunk), so the server paints no QR and the page's first load does not carry it; a failed read is no QR.
const useQr = () => {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    let live = true
    import('qrcode-generator')
      .then(({ default: qrcode }) => {
        const code = qrcode(0, 'M')
        code.addData(new URL(APP_PATH, window.location.origin).href)
        code.make()
        if (live) setSvg(code.createSvgTag({ cellSize: 4, scalable: true }))
      })
      .catch(() => {})
    return () => { live = false }
  }, [])
  return svg
}

const AppBlock = () => {
  const [, t] = useLanguage()
  const brand = useBrand()
  const menu = useMainRead('menu')
  const { items } = useCoupons({ packs: true })
  const qr = useQr()
  const photo = leadDishOf(menu.data)?.image
  const [first, second] = items

  return (
    <Section name='app'>
      <AppPanel>
        <div>
          <h2 id='landing-app-title'>{t('LANDING_GET_APP', 'Get our app')}</h2>
          <p>{t('LANDING_GET_APP_TEXT', 'Order faster and follow your order from your phone.')}</p>
          <Scan>
            {qr && (
              <Qr>
                <div role='img' aria-label={t('LANDING_DAYPART_QR_LABEL', 'QR code to get the app')} dangerouslySetInnerHTML={{ __html: qr }} />
                <small>{t('LANDING_DAYPART_SCAN', 'Scan with your phone camera to get the app.')}</small>
              </Qr>
            )}
            <Button size='lg' nativeButton={false} render={<a href={APP_PATH} />}>{t('CUSTOM_PAGE_GET_APP', 'Get the app')}</Button>
          </Scan>
        </div>
        <Phone aria-hidden='true'>
          <Screen>
            <ScreenBar>{brand.name}</ScreenBar>
            {first && <Tile $tone='primary'><b>{first.price}</b><small>{first.name}</small></Tile>}
            {second && <Tile><small>{second.name}</small></Tile>}
            {!first && photo && <img src={photo} alt='' loading='lazy' decoding='async' />}
            <Lines><i /><i /></Lines>
          </Screen>
        </Phone>
      </AppPanel>
    </Section>
  )
}

/**
 * `app`, the app's block: "Get our app", its line, the QR of the site's door to the app stores (`/app`; a phone keeps only the
 * button, it cannot scan itself) and a phone drawn in CSS whose screen shows the brand's name and its first offers (else the lead
 * dish's photo). The ids are the site's (`site.smart_banner.*`, else the project's: `smartBanner`); without an id there is nothing
 * to open and the block is not painted.
 */
export const DaypartApp = () => {
  const theme = useTheme()
  const { appleId, androidId } = smartBanner(theme, settings)
  return appleId || androidId ? <AppBlock /> : null
}
