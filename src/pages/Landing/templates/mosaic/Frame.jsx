import React from 'react'
import { Band, Wrap } from './styles'

export { useAccount } from '../hospitality/Frame'

/**
 * The band of a section of the Mosaic home: `<section id="landing-<name>">` named by the h2 whose id is `landing-<name>-title`.
 * `tone`: `paper` (the page), `cream` (the alternate surface) or `ink` (the inverse one). The loading bar and the failed read are
 * the editorial's (`Skeleton`, `ReadError`: templates/editorial/Frame.jsx).
 */
export const Section = ({ name, tone = 'paper', children }) => (
  <Band id={`landing-${name}`} data-landing-section={name} aria-labelledby={`landing-${name}-title`} $tone={tone}>
    <Wrap>{children}</Wrap>
  </Band>
)
