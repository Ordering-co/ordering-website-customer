import React from 'react'
import { HomeFooter } from '../editorial/Footer'
import { useAnchors } from './useAnchors'

/**
 * The Daypart footer: the editorial's (`HomeFooter`: the brand, the store's address and phone, the links, the app's badges and the
 * site's own footer) on the page's brown (the inverse surface), with the menu and the deals under "Menu" and the app and the
 * locations under "Company".
 */
export const DaypartFooter = () => (
  <HomeFooter anchors={useAnchors()} menuKeys={['featured', 'deals']} companyKeys={['app', 'locations']} />
)

export default DaypartFooter
