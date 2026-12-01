import React from 'react'
import { AllClosed, LocationDenied, NeedsAddress, NoDelivery, PhoneCoverage, useOpeningText } from './parts'

/**
 * The notices a selector shows over its list, from what `assign` decided (`ctx` is `useStoreSelector`'s): the browser's
 * location was refused, delivery needs an address, nobody delivers to it, only phone-only locations do, every location shown is closed.
 * `listed`: the stores the screen lists, which "closed everywhere" is about; `needsAddress` false for a screen that
 * lists stores anyway and does not ask for the address first.
 */
export const Notices = ({ ctx, brand, listed, needsAddress = true }) => {
  const opening = useOpeningText(listed, ctx.now)
  return (
    <>
      {ctx.geo.status === 'denied' && <LocationDenied ctx={ctx} />}
      {needsAddress && ctx.plan.needsAddress && <NeedsAddress ctx={ctx} />}
      {ctx.plan.noDelivery && <NoDelivery ctx={ctx} brand={brand} />}
      {ctx.plan.phoneCoverage && <PhoneCoverage ctx={ctx} brand={brand} />}
      {listed.length > 0 && listed.every((store) => !store.isOpen) && <AllClosed ctx={ctx} opening={opening} />}
    </>
  )
}
