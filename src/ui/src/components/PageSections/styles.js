import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { themeRadius, themeSpace, themeText } from '~/utils/themeTokens'

// The bands of a custom page are the home page's: its band (SectionRoot), its column (SectionInner) and its section title, so
// the vertical rhythm and the left edge are the same. What follows is only what a section of a custom page adds.

const phone = `${MOBILE_WEB_MAX_WIDTH - 1}px`

/** The body of a text section: plain text that keeps its line breaks, at a readable measure. */
export const Body = styled.p`
  margin: 0;
  max-width: 65ch;
  white-space: pre-line;
  overflow-wrap: anywhere;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body_lg')}
`

export const LegalCopy = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};

  a {
    color: ${({ theme }) => themeColor(theme, 'primary_text')};
    text-decoration: underline;
  }
`

// The title sits above the body, not at the far end of a head row
export const TitleGap = styled.div`
  margin-bottom: ${({ theme }) => themeSpace(theme, 'md')};
`

/** Text beside its photo from a desktop's width; on a phone the photo goes under the text. */
export const Split = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  align-items: center;

  @media (min-width: 64rem) {
    grid-template-columns: ${({ $image }) => ($image ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)')};
    gap: ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

export const Photo = styled.img`
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
`

export const Tiles = styled.ul`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: 0;
  padding: 0;
  list-style: none;

  @media (min-width: ${MOBILE_WEB_MAX_WIDTH}px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: ${({ theme }) => themeSpace(theme, 'lg')};
  }
`

export const Tile = styled.img`
  display: block;
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
`

/** The call to action: a band of the content's width on the theme's primary surface. */
export const Panel = styled.div`
  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  padding: ${({ theme }) => themeSpace(theme, 'xxl')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};

  @media (max-width: ${phone}) {
    padding: ${({ theme }) => themeSpace(theme, 'xl')};
    flex-direction: column;
    align-items: flex-start;
  }
`

export const PanelTitle = styled.h2`
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
  color: inherit;
  ${({ theme }) => themeText(theme, 'h2')}
`

/** A saved HTML fragment (already sanitized by the API): it adds no style of its own. */
export const Fragment = styled.div`
  overflow-wrap: anywhere;
  img, video, iframe {
    max-width: 100%;
  }
`
