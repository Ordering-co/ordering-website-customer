import styled, { css } from 'styled-components'

// Its own file, not styles.js: the home's App band (AppCta) loads that one, and the home never paints a section's width.

/**
 * The width a section asks for (`settings.width`) over the band every section paints (SectionRoot > SectionInner, whose column is
 * the theme's `Page width`). `full` bleeds: no side space and no limit; `contained` stops at the theme's contained maximum even when
 * its Page width is wide or full. The doubled `&&` wins over the band's own rule whatever the order of the styles. The box adds no
 * layout of its own (`display: contents`).
 */
export const WidthBox = styled.div`
  display: contents;

  ${({ $width }) => $width === 'full' && css`
    && > * { padding-inline: 0; }
    && > * > * { max-width: none; }
  `}
  ${({ $width, theme }) => $width === 'contained' && css`
    && > * > * { max-width: ${theme.values.components.theme.base.page_max_width}px; }
  `}
`
