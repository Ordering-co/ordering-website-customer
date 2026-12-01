import React from 'react'
import { SectionInner, SectionRoot } from '~/pages/Landing/sections/shared/styles'
import { sectionText } from './text'
import { Fragment } from './styles'
import { cleanCmsHtml } from '~ui/src/components/Cms/cmsHtml'

/** A saved HTML fragment. The API sanitizes it on save (`text.html`); the web cleans it again, as the footer does. */
export const Html = ({ section }) => {
  const { html } = sectionText(section)
  if (!html.trim()) return null
  return (
    <SectionRoot id={`page-section-${section.id}`} data-page-section='html'>
      <SectionInner>
        <Fragment dangerouslySetInnerHTML={{ __html: cleanCmsHtml(html, { keepLooks: true }) }} />
      </SectionInner>
    </SectionRoot>
  )
}
