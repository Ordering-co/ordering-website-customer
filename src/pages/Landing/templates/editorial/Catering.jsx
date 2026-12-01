import React from 'react'
import { useHistory } from 'react-router-dom'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { CATERING_PATH } from '../../../Catering/cateringRoute'
import { goTo } from '../../chrome/navigate'
import { ReadError, Section, useCatering } from './Frame'
import { TextLink, Tray, TrayName, TrayPhoto, TrayPrice, TrayText, Trays } from './styles'

/**
 * `deals`, "Feeding a group?": the main store's meal deals as trays (its categories of combos): photo, name,
 * description and price; they are the store's deals and its categories that read as for a group (party packs, trays, family meals);
 * when there is room, a deal with no photo closes the row as the accent card. The prices are the
 * main store's. No deals (or still loading): no section; a failed read, the message with a retry.
 */
export const EditorialCatering = () => {
  const [, t] = useLanguage()
  const history = useHistory()
  const [{ parsePrice }] = useUtils()
  const { deals, loading, trays: dishes } = useCatering()

  // an optional band: while it loads there is nothing yet, so a store without deals never flashes one
  if (loading) return null
  const title = t('LANDING_EDITORIAL_CATERING_TITLE', 'Feeding a group?')
  if (!dishes.length) return deals.error ? <Section name='deals' title={title} tone='ink'><ReadError retry={deals.retry} /></Section> : null

  return (
    <Section name='deals' title={title} tone='ink' action={<TextLink href={CATERING_PATH} onClick={goTo(history, CATERING_PATH)}>{t('LANDING_EDITORIAL_SEE_CATERING', 'See all catering')}</TextLink>}>
      <Trays>
        {dishes.map((dish) => {
          const accent = !dish.image
          return (
            <Tray key={dish.id} $accent={accent}>
              {!accent && <TrayPhoto><img src={dish.image} alt='' loading='lazy' decoding='async' /></TrayPhoto>}
              <TrayText>
                <TrayName>{dish.name}</TrayName>
                {dish.description && <p>{dish.description}</p>}
                {Number.isFinite(Number(dish.price)) && <TrayPrice $accent={accent}>{parsePrice(dish.price)}</TrayPrice>}
              </TrayText>
            </Tray>
          )
        })}
      </Trays>
    </Section>
  )
}
