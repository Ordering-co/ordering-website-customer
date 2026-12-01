import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { themeRadius, themeSpace, themeText } from '~/utils/themeTokens'

// A fixed shape in the surface of the theme, the photo fitted inside it
export const HeroMediaBox = styled.div`
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  aspect-ratio: ${({ $ratio }) => $ratio};
  overflow: hidden;
  ${({ $enhanced }) => $enhanced && 'position: relative;'}
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
`

export const HeroMediaImage = styled.img`
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
`

export const HeroMediaOverlay = styled.div`
  position: absolute;
  inset: 0;
  pointer-events: none;
  /* The video remains in the viewport for native autoplay while the poster is visible. */
  ${({ $visible, $video }) => !$visible && ($video ? 'opacity: 0;' : 'visibility: hidden;')}
`

export const HeroVideoFrame = styled.video`
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
`

export const HeroMediaControls = styled.div`
  position: absolute;
  inset-inline-end: ${({ theme }) => themeSpace(theme, 'sm')};
  inset-block-end: ${({ theme }) => themeSpace(theme, 'sm')};
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'sm')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  color: ${({ theme }) => themeColor(theme, 'text')};
`

export const HeroMediaCounter = styled.span`
  ${({ theme }) => themeText(theme, 'caption')}
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`
