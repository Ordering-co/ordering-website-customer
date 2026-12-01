import React from 'react'
import { HomeFooter } from '../editorial/Footer'
import { useAnchors } from './useAnchors'

/**
 * The Hospitality footer: the editorial's (`HomeFooter`: the brand, the store's address and phone, the links and the site's own
 * footer) with the menu and catering under "Menu" and the story, rewards, gift cards and stores under "Company".
 */
export const HospitalityFooter = () => <HomeFooter anchors={useAnchors()} menuKeys={['featured', 'deals']} companyKeys={['about', 'services', 'gallery', 'locations']} />

export default HospitalityFooter
