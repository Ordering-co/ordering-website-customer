import React from 'react'
import { useTheme } from 'styled-components'
import { HomeHero } from '~ui/src/components/HomeHero'
import { homeTemplate, HOME_TEMPLATE_EXPLORE, HOME_TEMPLATE_NEARBY } from '~ui/src/components/HomeHero/homeTemplate'
import { ExploreHeader } from '~ui/src/components/HomeExplore/ExploreHeader'
import { ExploreRoot, Wrap } from '~ui/src/components/HomeExplore/styles'
import { useFindBusiness } from '~ui/hooks/useFindBusiness'
import { NearbyBand } from './NearbyBand'

/**
 * The marketing page's hero: the home's design for the template the theme chose (`components.home_hero.base.template`),
 * with the search taking the customer to the stores as the home does. `hero`: the home's banner (its h1 is the page's
 * only one), without its "Do you have an account?" row (the page's header has the sign-in). `nearby`: only its band
 * (title, Delivery / Pickup, address and "See stores"), not the list of stores. `explore`: only its head (headline
 * and address), with "See stores", not the mosaic. The three render on the server: nothing here reads the window or
 * loads a chunk before an interaction.
 */
export const MarketplaceHero = () => {
  const theme = useTheme()
  const find = useFindBusiness()
  const template = homeTemplate(theme)
  if (template === HOME_TEMPLATE_NEARBY) return <NearbyBand {...find} />
  if (template === HOME_TEMPLATE_EXPLORE) {
    return (
      <ExploreRoot>
        <Wrap><ExploreHeader landing {...find} /></Wrap>
      </ExploreRoot>
    )
  }
  return <HomeHero {...find} hideLoginAccount />
}
