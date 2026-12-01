import React from 'react'
import { SectionInner, SectionRoot, SectionTitle } from '~/pages/Landing/sections/shared/styles'
import { isHttpUrl, sectionText } from './text'
import { Tile, Tiles, TitleGap } from './styles'

// the first row (three on a desktop) is in view as the page opens: it loads at once, the rest when it nears
const EAGER_TILES = 3

/** Square photos in a grid: two a row on a phone, three on a desktop. The photos carry no text: they are decoration. */
export const Gallery = ({ section }) => {
  const { title } = sectionText(section)
  const images = (Array.isArray(section.settings?.images) ? section.settings.images : []).filter(isHttpUrl)
  if (!images.length) return null
  const titleId = `page-section-${section.id}-title`
  return (
    <SectionRoot id={`page-section-${section.id}`} data-page-section='gallery' aria-labelledby={title ? titleId : undefined}>
      <SectionInner>
        {title && <TitleGap><SectionTitle id={titleId}>{title}</SectionTitle></TitleGap>}
        <Tiles>
          {images.map((src, index) => (
            <li key={`${index}-${src}`}>
              <Tile src={src} alt='' loading={index < EAGER_TILES ? undefined : 'lazy'} />
            </li>
          ))}
        </Tiles>
      </SectionInner>
    </SectionRoot>
  )
}
