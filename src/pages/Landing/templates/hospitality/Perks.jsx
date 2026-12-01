import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import { brandGift, brandRewards } from '~/utils/franchiseBrand'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { useBrand } from '../../sections/FranchiseHome'
import { useBrandLink } from '../editorial/Frame'
import { Section, useAccount } from './Frame'
import { GiftCard, Lede, Photo, Row, Split, Title } from './styles'

// the brand's photo of a block; one that does not load leaves the copy alone
const Picture = ({ src }) => {
  const [failed, setFailed] = useState(false)
  if (!src || failed) return null
  return <Photo><img src={src} alt='' loading='lazy' decoding='async' onError={() => setFailed(true)} /></Photo>
}

/**
 * `services`, the brand's rewards (`site.brand.rewards_*`, implementation notes): the title, its line and its photo, "Join rewards" when the
 * brand wrote a link that can be followed and "Sign in" (the access page). The project has no loyalty program of its own, so
 * without a title written there is no block.
 */
export const HospitalityRewards = () => {
  const [, t] = useLanguage()
  const rewards = brandRewards(useTheme())
  const link = useBrandLink()
  const account = useAccount()
  if (!rewards) return null
  const join = link(rewards.url)
  return (
    <Section name='services' tone='grey'>
      <Split $media={!!rewards.image}>
        <div>
          <Title id='landing-services-title'>{rewards.title}</Title>
          {rewards.text && <Lede>{rewards.text}</Lede>}
          <Row>
            {join && <Button nativeButton={false} render={<a {...join} />}>{t('LANDING_HOSPITALITY_REWARDS_JOIN', 'Join rewards')}</Button>}
            <Button appearance='outline' color='neutral' nativeButton={false} render={<a href={account.href} />} onClick={account.onClick}>{account.label}</Button>
          </Row>
        </div>
        <Picture src={rewards.image} />
      </Split>
    </Section>
  )
}

/**
 * `gallery`, the brand's eGift card (`site.brand.egift_*`): the title and its line, "Buy an eGift card" when the brand wrote a link
 * that can be followed, and beside them the brand's image or a card drawn with the brand's name. Without a title written there is no
 * block.
 */
export const HospitalityGift = () => {
  const [, t] = useLanguage()
  const gift = brandGift(useTheme())
  const brand = useBrand()
  const link = useBrandLink()
  const [failed, setFailed] = useState(false)
  if (!gift) return null
  const buy = link(gift.url)
  const photo = gift.image && !failed
  return (
    <Section name='gallery'>
      <Split $media>
        {photo
          ? <Photo><img src={gift.image} alt='' loading='lazy' decoding='async' onError={() => setFailed(true)} /></Photo>
          : <GiftCard role='img' aria-label={`${brand.name}: ${gift.title}`}><span>{brand.name}</span></GiftCard>}
        <div>
          <Title id='landing-gallery-title'>{gift.title}</Title>
          {gift.text && <Lede>{gift.text}</Lede>}
          {buy && <Row><Button nativeButton={false} render={<a {...buy} />}>{t('LANDING_HOSPITALITY_GIFT_BUY', 'Buy an eGift card')}</Button></Row>}
        </div>
      </Split>
    </Section>
  )
}
