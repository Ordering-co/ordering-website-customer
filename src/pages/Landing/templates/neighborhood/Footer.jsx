import React from 'react'
import { HomeFooter } from '../editorial/Footer'
import { Stripe } from './styles'
import { useAnchors } from './useAnchors'

/**
 * The Neighborhood footer: the editorial's (`HomeFooter`: the brand, the store's address and phone, the links, the app's badges and the
 * site's own footer) under the awning's stripe, with the menu's sections under "Menu" and the perks, the app and the shops under "Company".
 */
export const NeighborhoodFooter = () => (
  <HomeFooter anchors={useAnchors()} menuKeys={['featured', 'menu', 'deals']} companyKeys={['services', 'app', 'locations']} before={<Stripe aria-hidden='true' />} />
)

export default NeighborhoodFooter
