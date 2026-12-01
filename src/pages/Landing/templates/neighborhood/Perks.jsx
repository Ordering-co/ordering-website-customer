import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import { brandRewards } from '~/utils/franchiseBrand'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useBrand } from '../../sections/FranchiseHome'
import { useBrandLink } from '../editorial/Frame'
import { Section, useAccount } from './Frame'
import { Actions, Cta, PerksIn, PerksPhoto, Stripe, StripeTop, Ticket } from './styles'

/**
 * `services`, the perks (`site.brand.rewards_*`, the same setting as the Hospitality and Mosaic homes): on the red band under the awning's
 * stripe, the title the brand wrote ("Your first sub is on us"), its line, "Join rewards" when the brand wrote a link that can be
 * followed and "Sign in" (the access page, which sends the visitor back here; "My account" once signed in). Beside them the brand's
 * picture, or a ticket drawn with the brand's name. The project has no loyalty program of its own, so without a title written there
 * is no block (nothing here is written for the brand), and a picture that does not load leaves the ticket.
 */
export const NeighborhoodPerks = () => {
  const [, t] = useLanguage()
  const rewards = brandRewards(useTheme())
  const brand = useBrand()
  const link = useBrandLink()
  const account = useAccount()
  const [failed, setFailed] = useState(false)
  if (!rewards) return null
  const join = link(rewards.url)
  return (
    <Section name='services' tone='red'>
      <StripeTop aria-hidden='true' />
      <PerksIn>
        <div>
          <h2 id='landing-services-title'>{rewards.title}</h2>
          {rewards.text && <p>{rewards.text}</p>}
          <Actions>
            {join && <Cta {...join}>{t('LANDING_HOSPITALITY_REWARDS_JOIN', 'Join rewards')}</Cta>}
            <Cta $outline $edge='on_primary' href={account.href} onClick={account.onClick}>{account.label}</Cta>
          </Actions>
        </div>
        {rewards.image && !failed
          ? <PerksPhoto><img src={rewards.image} alt='' loading='lazy' decoding='async' onError={() => setFailed(true)} /></PerksPhoto>
          : <Ticket aria-hidden='true'><span>{brand.name}</span><Stripe /></Ticket>}
      </PerksIn>
    </Section>
  )
}
