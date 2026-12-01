import React from 'react'
import { SectionInner, SectionRoot, SectionTitle } from '~/pages/Landing/sections/shared/styles'
import { FaqList } from '../Faq'
import { faqSectionItems } from '../Faq/faqData'
import { TitleGap } from './styles'
import { sectionText } from './text'

export const Faq = ({ section }) => {
  const { title } = sectionText(section)
  const items = faqSectionItems(section)
  if (!items.length) return null

  const id = `page-section-${section.id}`
  const titleId = `${id}-title`
  return (
    <SectionRoot id={id} data-page-section='faq' aria-labelledby={title ? titleId : undefined}>
      <SectionInner>
        {title && <TitleGap><SectionTitle id={titleId}>{title}</SectionTitle></TitleGap>}
        <FaqList items={items} structuredData={false} />
      </SectionInner>
    </SectionRoot>
  )
}
