import React from 'react'
import { useTheme } from 'styled-components'
import { useLandingSections } from '../Landing/templates'
import { ClassicPage } from '../Landing/templates/classic/theme'
import { landingTemplate, siteMode } from '~/utils/siteSettings'
import { registerPageSection } from '~ui/src/components/PageSections/registry'

/**
 * `reviews`, `visit` and `locations` of a custom page are the home page's own sections, painted by the design the
 * site chose (`components.landing.base.template`) for its type: the main store's data they read is the home page's
 * (useStoreLanding, one cache), and a design or a type that has no such section paints nothing. They keep their own
 * title: the section's `text.title` does not change them.
 */
const fromHomePage = (key) => {
  const HomeSection = () => {
    // (nothing while the design's chunk loads: the section comes in when it arrives)
    const Section = useLandingSections(useTheme()).sections?.[key]
    return Section ? <Section /> : null
  }
  HomeSection.displayName = `HomePage(${key})`
  return HomeSection
}

;['reviews', 'visit', 'locations'].forEach((key) => registerPageSection(key, fromHomePage(key)))

/**
 * What the designs' sections need from their page: the classic design's header paints a global style (its title size and
 * section space), which the classic sections read. The custom page has no design header, so it paints that style itself.
 */
export const HomePageStyle = () => {
  const theme = useTheme()
  return siteMode(theme) !== 'marketplace' && landingTemplate(theme) === 'classic' ? <ClassicPage /> : null
}
