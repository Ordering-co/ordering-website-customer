import React from 'react'
import { SectionInner, SectionRoot } from '~/pages/Landing/sections/shared/styles'
import { Button } from '~ui/src/design-system/components/Button'
import { Panel, PanelTitle } from './styles'

/**
 * The band of a call to action: a title and one button, on the theme's primary surface (the button is the theme's
 * `inverse` one, which reads on it). `onClick` is for a link inside the app; without it the link is a plain one.
 */
export const Cta = ({ section, type, title, label, href, onClick }) => {
  const titleId = `page-section-${section.id}-title`
  return (
    <SectionRoot id={`page-section-${section.id}`} data-page-section={type} aria-labelledby={title ? titleId : undefined}>
      <SectionInner>
        <Panel>
          {title && <PanelTitle id={titleId}>{title}</PanelTitle>}
          <Button color='inverse' size='lg' nativeButton={false} render={<a href={href} onClick={onClick} />}>
            {label}
          </Button>
        </Panel>
      </SectionInner>
    </SectionRoot>
  )
}
