import React, { useMemo, useState } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { modalSectionLevel } from '~ui/src/components/Overlay/titleLevel'
import { BusinessLogo } from '../styles'
import { conditionLines, offerCode } from '../offerFacts'
import { useCopyCode } from '../useCopyCode'
import { CodeBlock, CopyAnnouncer, EndsLine, OfferDetail, OfferValue, PromotionsSearch, PromotionsState, ResultsCount, StoresLine } from '../parts'
import { Hint } from '../partsStyles'
import { Card, CardFoot, CardHead, CardList, Conditions, Name } from './classicStyles'

/* "Offer cards" (`classic`): the list of cards of today, refined. Each card starts with what the offer is worth, says where
   it works and when it ends, and carries its code with a Copy button; "View details" opens a dialog with the conditions in a
   list and the stores with "Order here". */

const OfferCard = ({ offer, view, copyApi, now, onOpen }) => {
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const code = offerCode(offer)
  // one line: what it applies to, its minimum and its cap
  const summary = conditionLines(offer, { t, parsePrice }).filter((line) => line.key !== 'limit').map((line) => line.text).join(' · ')
  return (
    <Card data-doc-section='promotion-card' aria-labelledby={`promotion-name-${offer.id}`}>
      <CardHead>
        <OfferValue offer={offer} size='lg' />
        {view.show.image && offer.image && <BusinessLogo bgimage={offer.image} aria-hidden='true' />}
      </CardHead>
      <Name id={`promotion-name-${offer.id}`} title={offer.name}>{offer.name}</Name>
      <Conditions>{summary}</Conditions>
      {view.show.stores && !view.singleStore && <StoresLine offer={offer} />}
      {view.show.expires && <EndsLine offer={offer} now={now} />}
      <CardFoot>
        {code
          ? <CodeBlock code={code} copyApi={copyApi} />
          : (
            <Hint>
              <Icon name='check' aria-hidden='true' /> {t('PROMO_APPLIES_BY_ITSELF', 'Applied automatically at checkout')}
            </Hint>
            )}
        <Button
          type='button'
          data-doc-control='promotion-open'
          {...view.actionProps}
          aria-haspopup='dialog'
          aria-label={t('PROMO_VIEW_DETAILS_OF', 'View details of _offer_').replace('_offer_', offer.name)}
          onClick={() => onOpen(offer)}
        >
          {t('PROMO_VIEW_DETAILS', 'View details')}
        </Button>
      </CardFoot>
    </Card>
  )
}

const ClassicPromotions = ({ view }) => {
  const theme = useTheme()
  const copyApi = useCopyCode()
  const now = useMemo(() => new Date(), [])
  const [openId, setOpenId] = useState(null)
  const open = view.offers.find((offer) => String(offer.id) === String(openId)) || null
  // in the dialog the offer's name is the title; its sections are the level below
  const sectionLevel = modalSectionLevel(theme)

  return (
    <>
      <PromotionsSearch view={view} />
      <CopyAnnouncer message={copyApi.message} />
      {view.searching && view.results > 0 && <ResultsCount count={view.results} />}
      {view.results > 0
        ? (
          <CardList>
            {view.offers.map((offer) => (
              <li key={offer.id}>
                <OfferCard offer={offer} view={view} copyApi={copyApi} now={now} onOpen={(item) => setOpenId(item.id)} />
              </li>
            ))}
          </CardList>
          )
        : <PromotionsState view={view} />}
      {open && (
        <DialogOverlay
          open
          onClose={() => setOpenId(null)}
          title={open.name}
          data-doc-section='promotion-details-dialog'
        >
          <OfferDetail offer={open} view={view} copyApi={copyApi} now={now} headingLevel={sectionLevel} />
        </DialogOverlay>
      )}
    </>
  )
}

export default ClassicPromotions
