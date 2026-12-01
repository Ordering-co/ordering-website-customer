import React, { useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { brandGift } from '~/utils/franchiseBrand'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { Button } from '~ui/src/design-system/components/Button'
import { goTo } from '../../chrome/navigate'
import { useBrand } from '../../sections/FranchiseHome'
import { ReadError, useBrandLink, useCatering } from '../editorial/Frame'
import { Cta } from '../neighborhood/styles'
import { hasPrice } from '../partyShoppe/text'
import { Band, Block, BlockPhoto, BlockShade, Body, CardArt, CardPhoto, Duo, Trays, Wrap } from './styles'

// the two blocks that share one band, side by side: the catering is `deals`, the gift card `gallery`
const KEYS = ['deals', 'gallery']
// the catering shows this many trays on its list
const LISTED = 3

const GiftBlock = ({ gift, id }) => {
  const [, t] = useLanguage()
  const brand = useBrand()
  const link = useBrandLink()
  // a picture that does not load leaves the card drawn with the brand's name
  const [failed, setFailed] = useState(false)
  const buy = link(gift.url)
  return (
    <Block id={id} $tone='gift' aria-labelledby='landing-gallery-title'>
      {gift.image && !failed
        ? <CardPhoto><img src={gift.image} alt='' loading='lazy' decoding='async' onError={() => setFailed(true)} /></CardPhoto>
        : <CardArt aria-hidden='true'>{brand.name}</CardArt>}
      <Body>
        <h2 id='landing-gallery-title'>{gift.title}</h2>
        {gift.text && <p>{gift.text}</p>}
        {buy && <Button size='lg' nativeButton={false} render={<a {...buy} />}>{t('LANDING_HOSPITALITY_GIFT_BUY', 'Buy an eGift card')}</Button>}
      </Body>
    </Block>
  )
}

const CateringBlock = ({ trays, error, retry }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const [{ parsePrice }] = useUtils()
  const path = menuPath(theme)
  const photo = trays.find((dish) => dish.image)?.image
  return (
    <Block $tone='catering' $bare={!photo} aria-labelledby='landing-deals-title'>
      {photo && <BlockPhoto src={photo} alt='' loading='lazy' decoding='async' />}
      <BlockShade />
      <Body>
        <h2 id='landing-deals-title'>{t('LANDING_MOSAIC_CATERING_TITLE', 'Catering for your crowd')}</h2>
        {trays.length > 0 && <p>{t('LANDING_MOSAIC_CATERING_TEXT', 'Party trays and family meals for the whole group.')}</p>}
        {trays.length > 0 && (
          <Trays>
            {trays.slice(0, LISTED).map((dish) => <li key={dish.id}><span>{dish.name}</span>{hasPrice(dish) && <b>{parsePrice(dish.price)}</b>}</li>)}
          </Trays>
        )}
        {trays.length > 0
          ? <Cta href={path} onClick={goTo(history, path)}>{t('LANDING_HOSPITALITY_ORDER_CATERING', 'Order catering')}</Cta>
          : error && <ReadError retry={retry} />}
      </Body>
    </Block>
  )
}

/**
 * The gift card and the catering as two blocks side by side : the brand's eGift card (`site.brand.egift_*`, `gallery`) and
 * the main store's real trays and packs (the editorial's catering band, `deals`). They are two keys of the theme (`pages.landing`)
 * painted in one band, so the one the theme shows first paints it and the other paints nothing; each block is there only when
 * the theme shows its key and it has something to say, and a lone block takes the whole width. Nothing to show (or still loading,
 * so a store with none never flashes a band): no section; a failed read of the trays with none to show, the message with a retry.
 * `own` is the key the component stands for.
 */
const Extras = ({ own }) => {
  const theme = useTheme()
  const { sections } = usePageSections('landing')
  const { deals, loading, trays } = useCatering()
  const visible = KEYS.filter((key) => sections.some((section) => section.key === key && section.visible))
  const gift = brandGift(theme)

  if (loading || visible[0] !== own) return null
  const cater = visible.includes('deals') && (trays.length > 0 || !!deals.error)
  const give = visible.includes('gallery') && !!gift
  if (!cater && !give) return null
  // the band is named for its first block (the catering); the gift card beside it has its own id, which the header and the footer link to
  return (
    <Band id={cater ? 'landing-deals' : 'landing-gallery'} data-landing-section={cater ? 'deals' : 'gallery'}>
      <Wrap>
        <Duo $count={Number(cater) + Number(give)}>
          {cater && <CateringBlock trays={trays} error={deals.error} retry={deals.retry} />}
          {give && <GiftBlock id={cater ? 'landing-gallery' : undefined} gift={gift} />}
        </Duo>
      </Wrap>
    </Band>
  )
}

export const MosaicCatering = () => <Extras own='deals' />
export const MosaicGift = () => <Extras own='gallery' />
