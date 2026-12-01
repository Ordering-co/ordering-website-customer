import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { goTo } from '../../chrome/navigate'
import { ReadError, useCatering } from '../editorial/Frame'
import { hasPrice } from '../partyShoppe/text'
import { Section } from './Frame'
import { CateringIn, Cta, Tray, TrayText, Trays } from './styles'

/**
 * `deals`, the catering: "Catering, neighborhood style" on the carbon band, the line of the Mosaic and Hospitality homes and, beside
 * it, the menu's real trays and packs (the editorial's catering band): a card with its photo, name and price, and a pack with no photo
 * as the mustard card across the row. "Order catering" leads to the order flow; nothing is added to the cart. Nothing to show (or still
 * loading, so a store with none never flashes a band): no section; a failed read with none to show, the message with a retry.
 */
export const NeighborhoodCatering = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const [{ parsePrice }] = useUtils()
  const { deals, loading, trays } = useCatering()

  if (loading) return null
  if (!trays.length) {
    return deals.error
      ? <Section name='deals' tone='ink' title={t('LANDING_NEIGHBORHOOD_CATERING_TITLE', 'Catering, neighborhood style')}><ReadError retry={deals.retry} /></Section>
      : null
  }
  const path = menuPath(theme)
  return (
    <Section name='deals' tone='ink'>
      <CateringIn>
        <div>
          <h2 id='landing-deals-title'>{t('LANDING_NEIGHBORHOOD_CATERING_TITLE', 'Catering, neighborhood style')}</h2>
          <p>{t('LANDING_MOSAIC_CATERING_TEXT', 'Party trays and family meals for the whole group.')}</p>
          <Cta href={path} onClick={goTo(history, path)}>{t('LANDING_HOSPITALITY_ORDER_CATERING', 'Order catering')}</Cta>
        </div>
        <Trays>
          {trays.map((dish) => {
            const plain = !dish.image
            const price = hasPrice(dish) && <b>{parsePrice(dish.price)}</b>
            return (
              <Tray key={dish.id} $plain={plain}>
                {!plain && <img src={dish.image} alt='' loading='lazy' decoding='async' />}
                <TrayText $plain={plain}>
                  <h3>{dish.name}</h3>
                  {plain && dish.description && <span>{dish.description}</span>}
                  {!plain && price}
                </TrayText>
                {plain && price}
              </Tray>
            )
          })}
        </Trays>
      </CateringIn>
    </Section>
  )
}
