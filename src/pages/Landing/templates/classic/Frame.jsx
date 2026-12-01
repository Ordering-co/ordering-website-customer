import React from 'react'
import { SkeletonBlock, SkeletonGrid } from '../../sections/shared/styles'
import { Band, Head, Inner, Title } from './frameStyles'
import { WIDE_RATIO } from './theme'

/**
 * The frame of a section of the classic design: `<section id="landing-<name>">` named by its h2 (`title`), `action`
 * (a link) beside it. A section with nothing to show does not render this at all: no title, no gap.
 */
export const ClassicSection = ({ name, title, action, children }) => {
  const titleId = `landing-${name}-title`
  return (
    <Band id={`landing-${name}`} data-landing-section={name} data-classic-band aria-labelledby={titleId}>
      <Inner>
        <Head>
          <Title id={titleId}>{title}</Title>
          {action}
        </Head>
        {children}
      </Inner>
    </Band>
  )
}

/** What a section shows while it loads: a title bar and `items` blocks of the final layout (their minimum column and aspect ratio). */
export const ClassicSkeleton = ({ name, items = 3, min, ratio = WIDE_RATIO }) => (
  <Band id={`landing-${name}`} data-landing-section={name} data-classic-band aria-busy='true'>
    <Inner aria-hidden='true'>
      <Head><SkeletonBlock $tone='alt' $width='30%' /></Head>
      <SkeletonGrid $min={min}>
        {Array.from({ length: items }, (_, index) => <SkeletonBlock key={index} $tone='alt' $ratio={ratio} />)}
      </SkeletonGrid>
    </Inner>
  </Band>
)
