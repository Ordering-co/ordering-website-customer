import React from 'react'
import { SectionInner, SectionRoot, SectionTitle } from '~/pages/Landing/sections/shared/styles'
import { textLinks } from '../Faq/textLinks'
import { isHttpUrl, sectionText } from './text'
import { Body, LegalCopy, Photo, Split, TitleGap } from './styles'

const LinkedParagraphs = ({ body }) => (
  <LegalCopy>
    {body.split(/\r?\n(?:[ \t]*\r?\n)+/).map((paragraph, index) => (
      <Body key={index}>
        {textLinks(paragraph).map((part, position) => {
          if (typeof part === 'string') return part
          return isHttpUrl(part.href) ? <a key={position} href={part.href}>{part.href}</a> : part.href
        })}
      </Body>
    ))}
  </LegalCopy>
)

export const RichTextContent = ({ section, titleId, linkUrls = false }) => {
  const { title, body } = sectionText(section)
  const image = isHttpUrl(section.settings?.image) ? section.settings.image : null
  return (
    <Split $image={!!image}>
      <div>
        {title && <TitleGap><SectionTitle id={titleId}>{title}</SectionTitle></TitleGap>}
        {body && (linkUrls ? <LinkedParagraphs body={body} /> : <Body>{body}</Body>)}
      </div>
      {image && <Photo src={image} alt='' loading='lazy' />}
    </Split>
  )
}

/** A title and a text, with its photo beside it from a desktop's width (under it on a phone). */
export const RichText = ({ section }) => {
  const { title, body } = sectionText(section)
  if (!title && !body && !isHttpUrl(section.settings?.image)) return null
  const titleId = title ? `page-section-${section.id}-title` : undefined
  return (
    <SectionRoot id={`page-section-${section.id}`} data-page-section='rich_text' aria-labelledby={titleId}>
      <SectionInner>
        <RichTextContent section={section} titleId={titleId} />
      </SectionInner>
    </SectionRoot>
  )
}
