import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import { brandRewards } from '~/utils/franchiseBrand'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { useBrandLink } from '../editorial/Frame'
import { Lede, Photo, Row, Title } from '../hospitality/styles'
import { Section, useAccount } from './Frame'
import { Club } from './styles'

/**
 * `services`, the loyalty club (`site.brand.rewards_*`, the Hospitality home's own setting): its title, its line and its photo, "Join
 * now" when the brand wrote a link that can be followed and "Sign in" (the access page, which sends the visitor back here; "My
 * account" once signed in). The project has no loyalty program of its own, so without a title written there is no block, and a
 * photo that does not load leaves the copy alone.
 */
export const MosaicClub = () => {
  const [, t] = useLanguage()
  const rewards = brandRewards(useTheme())
  const link = useBrandLink()
  const account = useAccount()
  const [failed, setFailed] = useState(false)
  if (!rewards) return null
  const join = link(rewards.url)
  const photo = rewards.image && !failed
  return (
    <Section name='services' tone='cream'>
      <Club $media={!!photo}>
        <div>
          <Title id='landing-services-title'>{rewards.title}</Title>
          {rewards.text && <Lede>{rewards.text}</Lede>}
          <Row>
            {join && <Button size='lg' nativeButton={false} render={<a {...join} />}>{t('LANDING_MOSAIC_JOIN', 'Join now')}</Button>}
            <Button size='lg' appearance='outline' color='neutral' nativeButton={false} render={<a href={account.href} />} onClick={account.onClick}>{account.label}</Button>
          </Row>
        </div>
        {photo && <Photo><img src={rewards.image} alt='' loading='lazy' decoding='async' onError={() => setFailed(true)} /></Photo>}
      </Club>
    </Section>
  )
}
