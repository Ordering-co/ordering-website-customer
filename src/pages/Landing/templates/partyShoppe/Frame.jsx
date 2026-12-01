import React from 'react'
import { Band, Head, Lede, Title, Wrap } from './styles'

/**
 * The band of a section of the Party Shoppe home: `<section id="landing-<name>">` named by its h2, with an optional line and
 * `action` (a link) at its end. `tone`: `paper`, `cream`, `ink` or `mustard`. The loading bar and the failed read are the editorial's
 * (`Skeleton`, `ReadError`: templates/editorial/Frame.jsx), which any band takes.
 */
export const Section = ({ name, title, lede, action, tone = 'paper', children }) => (
  <Band id={`landing-${name}`} data-landing-section={name} aria-labelledby={`landing-${name}-title`} $tone={tone}>
    <Wrap>
      <Head>
        <div>
          <Title id={`landing-${name}-title`}>{title}</Title>
          {lede && <Lede $tone={tone}>{lede}</Lede>}
        </div>
        {action}
      </Head>
      {children}
    </Wrap>
  </Band>
)
