import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { themeRadius, themeSpace } from '~/utils/themeTokens'

export const VideoBox = styled.div`
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
`

const frame = css`
  display: block;
  position: absolute;
  inset: 0;
  border: 0;
  width: 100%;
  height: 100%;
`

export const VideoPoster = styled.img`
  ${frame}
  object-fit: cover;
`

export const VideoEmbed = styled.iframe`
  ${frame}
  opacity: ${({ $loaded }) => $loaded ? 1 : 0};
`

export const VideoFile = styled.video`
  ${frame}
  object-fit: contain;
`

export const VideoAction = styled.div`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  cursor: pointer;
`
