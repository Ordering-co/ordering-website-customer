import styled from 'styled-components'

// The page's h1 while the hero has no store yet: heard, not seen
export const OffscreenTitle = styled.h1`
  position: absolute;
  inline-size: 0;
  block-size: 0;
  margin: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`
