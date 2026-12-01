import React from 'react'
import { LEGAL_SLUGS } from '~/utils/pageSections'
import { LegalTabs } from './LegalTabs'
import { pageSectionComponent, sectionsToPaint } from './registry'
import { WidthBox } from './WidthBox'

export { pageSectionComponent, registerPageSection, sectionsToPaint } from './registry'

const WIDTHS = ['contained', 'full']
const legalIds = ['restaurant', 'platform']

// without `width` the section follows the theme's Page width (its band's own column)
const WithWidth = ({ section, children }) => {
  const width = WIDTHS.includes(section.settings?.width) ? section.settings.width : null
  return width ? <WidthBox $width={width} data-section-width={width}>{children}</WidthBox> : children
}

/** A legal template groups its two named sections (with the width of the first); any other sections keep their order. */
export const PageSections = ({ sections, slug, title }) => {
  const ordered = sectionsToPaint(sections)
  const legal = LEGAL_SLUGS.includes(slug)
    ? legalIds.map(id => ordered.find(section => section.id === id && section.type === 'rich_text'))
    : []
  const [restaurant, platform] = legal
  const firstLegal = restaurant && platform ? ordered.find(section => legal.includes(section)) : null

  return ordered.map(section => {
    if (firstLegal && legal.includes(section)) {
      return section === firstLegal ? <WithWidth key={section.id} section={section}><LegalTabs sections={legal} title={title} /></WithWidth> : null
    }
    const Section = pageSectionComponent(section.type)
    return Section ? <WithWidth key={section.id} section={section}><Section section={section} /></WithWidth> : null
  })
}

export default PageSections
