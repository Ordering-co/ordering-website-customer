import React, { useMemo, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { ORDER_TYPES } from '~/utils/orderTypes'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { goTo, isPlainClick } from '../../chrome/navigate'
import { storeOrderPath } from '../../sections/FranchiseHome/storeEntry'
import { fill } from '../../sections/FranchiseHome/text'
import { acceptsOnlineOrders } from '../../sections/Locations/orderingMode'
import { ReadError, useMainRead } from '../editorial/Frame'
import { Section } from './Frame'
import { Count, Fine, PacksTitle, PartyCopy, PartyGrid, Plan, Planner, Thumb, Total } from './styles'
import { DEFAULT_PEOPLE, MAX_PEOPLE, MIN_PEOPLE, PEOPLE_STEP, planFor, planTotal, traysOf } from './text'
import { useOrderStore, useStoreOrdering } from './useOrderStore'

// a dish of the plan: its photo, or, for one with none (a pack), a plain tile that says so
const Picture = ({ dish }) => (
  <Thumb>{dish.image ? <img src={dish.image} alt='' loading='lazy' decoding='async' /> : <Icon name='bag' aria-hidden='true' />}</Thumb>
)

/**
 * `services`, "Feeding a crowd?": how many people (4 to 60) and the real trays of the menu that feed them, with their prices
 * and the estimated total (`planFor`: the trays of each kind that cover two pieces a person with the least left over). The
 * ready-made packs of the menu ("Family Meal Deal", with or without a photo) are listed under the plan. "Order party trays"
 * enters the shop the order starts at for pickup, through the store selector's own entry (nothing is added to the cart from here).
 * A menu with no trays: no section; loading is nothing yet (an optional band never flashes), a failed read with nothing to show, the
 * message with a retry.
 */
export const PartyPlanner = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const [{ site }] = useSite()
  const [{ parsePrice }] = useUtils()
  const menu = useMainRead('menu')
  const { store } = useOrderStore()
  const { entry, pickup } = useStoreOrdering()
  const [people, setPeople] = useState(DEFAULT_PEOPLE)
  const { trays, packs } = useMemo(() => traysOf(menu.data), [menu.data])
  const plan = useMemo(() => planFor(people, trays), [people, trays])

  if (menu.loading) return null
  const title = t('LANDING_PARTY_PLANNER_TITLE', 'Feeding a crowd?')
  if (!trays.length) return menu.error ? <Section name='services' title={title}><ReadError retry={menu.retry} /></Section> : null

  const path = menuPath(theme)
  // the shop's own page and the entry when it takes online orders; else the menu's address, where the visitor chooses
  const direct = store && acceptsOnlineOrders(store)
  const href = direct ? storeOrderPath(theme, site, store) : path
  const order = (event) => {
    if (!isPlainClick(event)) return
    event.preventDefault()
    if (direct) entry.enter(store, pickup ? { type: ORDER_TYPES.PICKUP } : undefined)
    else history.push(path)
  }
  const more = () => setPeople((count) => Math.min(MAX_PEOPLE, count + PEOPLE_STEP))
  const less = () => setPeople((count) => Math.max(MIN_PEOPLE, count - PEOPLE_STEP))

  return (
    <Section name='services' title={title}>
      <PartyGrid>
        <PartyCopy>
          <p>{t('LANDING_PARTY_PLANNER_TEXT', 'Party trays from the menu. Tell us how many people and we build the order. Pick it up at your shop at the time you choose.')}</p>
          <Button appearance='outline' color='neutral' nativeButton={false} render={<a href={path} onClick={goTo(history, path)} />}>{t('LANDING_PARTY_SEE_MENU', 'See the whole menu')}</Button>
        </PartyCopy>
        <Planner data-party-planner=''>
          <Count>
            <Button type='button' shape='icon' appearance='outline' color='neutral' aria-label={t('LANDING_PARTY_FEWER', 'Fewer people')} disabled={people <= MIN_PEOPLE} onClick={less}><Icon name='dashLg' aria-hidden='true' /></Button>
            <output aria-live='polite'>{people}</output>
            <Button type='button' shape='icon' appearance='outline' color='neutral' aria-label={t('LANDING_PARTY_MORE', 'More people')} disabled={people >= MAX_PEOPLE} onClick={more}><Icon name='plusLg' aria-hidden='true' /></Button>
            <small>{t('LANDING_PARTY_PEOPLE', 'people')}</small>
          </Count>
          <Plan aria-label={t('LANDING_PARTY_PLAN', 'Your party order')}>
            {plan.map(({ dish, qty }) => (
              <li key={dish.id}>
                <Picture dish={dish} />
                <span>
                  <b>{qty > 1 ? `${qty} × ${dish.name}` : dish.name}</b>
                  <small>{dish.description || fill(t('LANDING_PARTY_PIECES', '_count_ pieces'), { count: dish.pieces })}</small>
                </span>
                <span className='price'>{parsePrice(Number(dish.price) * qty)}</span>
              </li>
            ))}
          </Plan>
          {packs.length > 0 && (
            <>
              <PacksTitle>{t('LANDING_PARTY_PACKS', 'Ready-made packs')}</PacksTitle>
              <Plan>
                {packs.map((dish) => (
                  <li key={dish.id}>
                    <Picture dish={dish} />
                    <span>
                      <b>{dish.name}</b>
                      {dish.description && <small>{dish.description}</small>}
                    </span>
                    <span className='price'>{parsePrice(dish.price)}</span>
                  </li>
                ))}
              </Plan>
            </>
          )}
          <Total>
            <span>{t('LANDING_PARTY_TOTAL', 'Estimated total')} <strong>{parsePrice(planTotal(plan))}</strong></span>
            <Button nativeButton={false} render={<a href={href} onClick={order} />}>{t('LANDING_PARTY_ORDER_TRAYS', 'Order party trays')}</Button>
          </Total>
          <Fine>{t('LANDING_PARTY_PRICES_VARY', 'Prices and hours vary by shop.')}</Fine>
          {entry.dialog}
        </Planner>
      </PartyGrid>
    </Section>
  )
}
