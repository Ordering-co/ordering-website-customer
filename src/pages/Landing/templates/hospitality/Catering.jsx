import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { goTo } from '../../chrome/navigate'
import { ReadError, useCatering } from '../editorial/Frame'
import { hasPrice } from '../partyShoppe/text'
import { Section } from './Frame'
import { Head, Lede, Row, TrayName, TrayPic, TrayText, Trays, Title } from './styles'
import { cateringPathOf } from './text'

/**
 * `deals`, "Party trays and family meals": the main store's real trays and packs (the editorial's catering band: its meal deals and the
 * categories that read as for a group, up to three, with their photo, name, description and price; a dish with no photo keeps its
 * frame). "Order catering" leads to the Catering page (the order flow when the site has none). No trays (or still loading): no section, so a store
 * with none never flashes one; a failed read with nothing to show, the message with a retry.
 */
export const HospitalityCatering = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const [{ parsePrice }] = useUtils()
  const { deals, loading, trays } = useCatering()

  if (loading) return null
  const title = <Title id='landing-deals-title'>{t('LANDING_HOSPITALITY_CATERING_TITLE', 'Party trays and family meals')}</Title>
  if (!trays.length) return deals.error ? <Section name='deals' tone='grey'>{title}<ReadError retry={deals.retry} /></Section> : null

  const path = cateringPathOf(theme, settings)
  return (
    <Section name='deals' tone='grey'>
      <Head>
        {title}
        <Lede>{t('LANDING_HOSPITALITY_CATERING_TEXT', 'Feeding the office, the team or the whole block? Order a tray and pick it up ready.')}</Lede>
      </Head>
      <Trays $count={trays.length}>
        {trays.map((dish) => (
          <article key={dish.id}>
            <TrayPic $empty={!dish.image}>{dish.image ? <img src={dish.image} alt='' loading='lazy' decoding='async' /> : <Icon name='bag' size='lg' aria-hidden='true' />}</TrayPic>
            <TrayName>
              <span>{dish.name}</span>
              {hasPrice(dish) && <em>{parsePrice(dish.price)}</em>}
            </TrayName>
            {dish.description && <TrayText>{dish.description}</TrayText>}
          </article>
        ))}
      </Trays>
      <Row>
        <Button nativeButton={false} render={<a href={path} />} onClick={goTo(history, path)}>{t('LANDING_HOSPITALITY_ORDER_CATERING', 'Order catering')}</Button>
      </Row>
    </Section>
  )
}
