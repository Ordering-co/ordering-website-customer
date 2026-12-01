import React from 'react'
import { Band, Head, Title, Wrap } from './styles'

export { useAccount } from '../hospitality/Frame'

/**
 * The band of a section of the Neighborhood home: `<section id="landing-<name>">` named by the h2 whose id is `landing-<name>-title`,
 * `title` with `action` (a count, the arrows of a row) at its end; without a title the band holds only its children (they bring
 * their own h2). `tone`: `cream` (the page), `paper`, `red` or `ink`. The loading bar and the failed read are the editorial's
 * (`Skeleton`, `ReadError`: templates/editorial/Frame.jsx).
 */
export const Section = ({ name, tone = 'cream', title, action, children, ...rest }) => (
  <Band id={`landing-${name}`} data-landing-section={name} aria-labelledby={`landing-${name}-title`} $tone={tone} {...rest}>
    <Wrap>
      {title && <Head><Title id={`landing-${name}-title`}>{title}</Title>{action}</Head>}
      {children}
    </Wrap>
  </Band>
)
