import React from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { storeSelectorLayout } from '~/utils/siteSettings'
import { useFranchiseStores } from '../../useFranchiseStores'
import { LocationsSection, useNow } from '../Locations'
import { storeStatus } from '../Locations/status'
import { LandingSkeleton } from '../shared/LandingSection'
import { ErrorBox, Muted, SkeletonBlock } from '../shared/styles'
import { placesOf } from './geo'
import { useStoreSelector } from './storeEntry'
import { brandWord, fill } from './text'
import { StripCount, StripInner, StripPlaces, StripRoot, StripText } from './styles'
import { useBrand } from './useBrand'
import { useCount } from './useCount'

/**
 * "2 open now · 4 locations": how many stores there are and, when some are open at this moment (each in its own zone,
 * `storeStatus`), how many. A franchise with no stores has no line.
 */
export const useStoresSummary = (stores) => {
  const [, t] = useLanguage()
  const count = useCount()
  const now = useNow()
  if (!stores?.length) return ''
  const open = stores.filter((store) => storeStatus(store, now)?.open).length
  return [
    ...(open ? [fill(t('LANDING_LOCATIONS_OPEN_NOW', '_count_ open now'), { count: open })] : []),
    count(stores.length, t('LANDING_LOCATIONS_COUNT_ONE', '_count_ location'), t('LANDING_LOCATIONS_COUNT_OTHER', '_count_ locations'))
  ].join(' · ')
}

/**
 * Layout `cards`: the store cards of "Our locations" under the hero, titled "Pick your {brand}" with the summary line
 * ("2 open now · 4 locations"), with no map (`/locations` has it, "See all locations"). It is the `landing-locations`
 * section, which the header's "Our locations" link scrolls to; the design's own `locations` section paints nothing in this layout (FranchiseHome), and a
 * theme that hides `locations` hides this too.
 */
export const BrandLocations = () => {
  const [, t] = useLanguage()
  const { isVisible } = usePageSections('landing')
  const brand = useBrand()
  const { data: stores } = useFranchiseStores()
  const summary = useStoresSummary(stores)
  if (!isVisible('locations')) return null
  // the title names the brand: while its name is still to come (a site with no name of its own waits for the main
  // store), the section is the skeleton it has while the stores load
  if (brand.loading && !brand.name) return <LandingSkeleton name='locations' tone='alt' items={3} min='30ch' ratio='3 / 2' />
  return <LocationsSection title={fill(t('LANDING_PICK_YOUR_BRAND', 'Pick your _brand_'), { brand: brandWord(t, brand.name) })} description={summary || undefined} />
}

/**
 * Layouts `nearest`, `steps` and `list_map`: a strip under the hero with how many locations there are, up to five of
 * their cities (the city of each address, else the store's name) and "See all locations", which opens the selector
 * (storeEntry.js). The design's own `locations` section stays where it is. Decisions: a franchise with ONE store has its
 * strip too ("1 location" and "See all locations": the way to the selector stays); one with no store has none; while the
 * stores load the strip is a bar of the same size; when they fail the strip shows the message with a retry only if the theme hides the
 * `locations` section (otherwise that section already shows it, and two identical messages would be noise).
 */
export const StoresStrip = () => {
  const [, t] = useLanguage()
  const count = useCount()
  const selector = useStoreSelector()
  const { isVisible } = usePageSections('landing')
  const { data: stores, loading, error, retry } = useFranchiseStores()

  if (!stores) {
    if (loading) {
      return (
        <StripRoot data-franchise-strip='' aria-busy='true'>
          <StripInner aria-hidden='true'><SkeletonBlock $tone='alt' $width='40%' /></StripInner>
        </StripRoot>
      )
    }
    if (!error || isVisible('locations')) return null
    return (
      <StripRoot data-franchise-strip='' aria-label={t('LANDING_OUR_LOCATIONS', 'Our locations')}>
        <StripInner>
          <ErrorBox role='alert'>
            <Muted>{t('BUSINESSES_COULD_NOT_LOAD', "We couldn't load the stores")}</Muted>
            <Button type='button' onClick={retry}>{t('RETRY', 'Retry')}</Button>
          </ErrorBox>
        </StripInner>
      </StripRoot>
    )
  }
  if (!stores.length) return null

  const places = placesOf(stores)
  // no accessible name: a named section is a landmark, and "Our locations" is the design's own section (same name twice)
  return (
    <StripRoot data-franchise-strip=''>
      <StripInner>
        <StripText>
          <StripCount>{count(stores.length, t('LANDING_LOCATIONS_COUNT_ONE', '_count_ location'), t('LANDING_LOCATIONS_COUNT_OTHER', '_count_ locations'))}</StripCount>
          {places.length > 0 && <StripPlaces>{places.join(' · ')}</StripPlaces>}
        </StripText>
        <Button appearance='link' nativeButton={false} render={<a href={selector.href} onClick={selector.onLinkClick} />}>
          {t('LANDING_SEE_ALL_LOCATIONS', 'See all locations')}
          <Icon name='arrowRight' />
        </Button>
      </StripInner>
    </StripRoot>
  )
}

/** What goes under the brand hero by `components.store_selector.base.layout`: the cards, or the strip. */
export const BrandStores = () => (storeSelectorLayout(useTheme()) === 'cards' ? <BrandLocations /> : <StoresStrip />)
