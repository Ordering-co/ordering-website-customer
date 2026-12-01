import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { themeBorderStyle, themeBorderWidth, themeMedia, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'

// The live sections in the look of ANY home: they sit in the home's band (SectionRoot) and column, and every value is the
// theme's (docs/THEMING.md), so a home that is not Editorial gets its own colors, type and radius.

const phone = `(width < ${MOBILE_WEB_MAX_WIDTH}px)`
const line = (theme, color = 'border') => `${themeBorderWidth(theme, 'thin', { fixed: true })} ${themeBorderStyle(theme)} ${themeColor(theme, color)}`

export const Lead = styled.p`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'lg')};
  max-width: 65ch;
  white-space: pre-line;
  overflow-wrap: anywhere;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body_lg')}
`

// ---- store finder ---------------------------------------------------------------

export const Tools = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'lg')};
`

// the search box keeps a readable width; the piece itself is left as it is
export const Search = styled.div`
  min-width: min(100%, ${({ theme }) => themeMedia(theme, '3xl')});
`

export const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const Showing = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
`

export const More = styled.div`
  margin-top: ${({ theme }) => themeSpace(theme, 'lg')};
`

export const MapSpace = styled.div`
  margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
`

// ---- one store (store_card, call_store) ------------------------------------------

export const Box = styled.div`
  box-sizing: border-box;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  max-width: 64ch;
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  border: ${({ theme }) => line(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body')}

  p, dl, dd { margin: 0; }
  dl { display: grid; gap: ${({ theme }) => themeSpace(theme, 'sm')}; }
  dt { color: ${({ theme }) => themeColor(theme, 'text_muted')}; ${({ theme }) => themeText(theme, 'caption')} }
  dd span { display: block; }
  a { color: ${({ theme }) => themeColor(theme, 'primary_text')}; }
`

export const StoreName = styled.h3`
  margin: 0;
  overflow-wrap: anywhere;
  ${({ theme }) => themeText(theme, 'h3')}
`

export const Today = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
`

export const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin-top: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const Picker = styled.div`
  max-width: 64ch;
  margin-bottom: ${({ theme }) => themeSpace(theme, 'md')};
`

// ---- catering menu ----------------------------------------------------------------

export const Trays = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(${({ theme }) => themeMedia(theme, '3xl')}, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  margin: 0;
  padding: 0;
  list-style: none;
`

export const Tray = styled.li`
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: ${({ theme }) => line(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  color: ${({ theme }) => themeColor(theme, 'text')};

  img {
    display: block;
    width: 100%;
    aspect-ratio: 4 / 3;
    object-fit: cover;
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  }
`

export const TrayText = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding: ${({ theme }) => themeSpace(theme, 'lg')};

  h3 { margin: 0; overflow-wrap: anywhere; ${({ theme }) => themeText(theme, 'h3')} }
  p { margin: 0; color: ${({ theme }) => themeColor(theme, 'text_muted')}; overflow-wrap: anywhere; }
`

export const TrayFoot = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin-top: auto;

  b { color: ${({ theme }) => themeColor(theme, 'primary_text')}; ${({ theme }) => themeText(theme, 'h4')} }
`

// ---- brand numbers, timeline, steps -----------------------------------------------

export const Numbers = styled.ul`
  display: grid;
  grid-template-columns: repeat(${({ $count }) => $count}, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  margin: 0;
  padding: 0;
  list-style: none;

  li { display: grid; align-content: start; gap: ${({ theme }) => themeSpace(theme, 'xs')}; min-width: 0; }
  b {
    color: ${({ theme }) => themeColor(theme, 'primary_text')};
    font-variant-numeric: lining-nums tabular-nums;
    ${({ theme }) => themeText(theme, 'h1')}
  }
  span { max-width: 28ch; overflow-wrap: anywhere; color: ${({ theme }) => themeColor(theme, 'text')}; }

  @media ${phone} {
    grid-template-columns: ${({ $count }) => ($count > 1 ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)')};
  }
`

export const Milestones = styled.ol`
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: ${({ theme }) => line(theme)};

  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 3fr);
    gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'xl')};
    align-items: baseline;
    padding-block: ${({ theme }) => themeSpace(theme, 'lg')};
    border-bottom: ${({ theme }) => line(theme)};
  }
  b { color: ${({ theme }) => themeColor(theme, 'primary_text')}; ${({ theme }) => themeText(theme, 'h3')} }
  h3 { margin: 0; overflow-wrap: anywhere; ${({ theme }) => themeText(theme, 'h3')} }
  p { margin: ${({ theme }) => themeSpace(theme, 'xs')} 0 0; max-width: 56ch; white-space: pre-line; overflow-wrap: anywhere; }

  @media ${phone} {
    li { grid-template-columns: minmax(0, 1fr); }
  }
`

export const Steps = styled.ol`
  display: grid;
  grid-template-columns: repeat(${({ $count }) => Math.min($count, 4)}, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  margin: 0;
  padding: 0;
  list-style: none;

  li { display: grid; align-content: start; gap: ${({ theme }) => themeSpace(theme, 'sm')}; min-width: 0; overflow-wrap: anywhere; }
  b { color: ${({ theme }) => themeColor(theme, 'primary_text')}; ${({ theme }) => themeText(theme, 'h2')} }
  h3 { margin: 0; ${({ theme }) => themeText(theme, 'h3')} }
  p { margin: 0; white-space: pre-line; }

  @media (width < ${MOBILE_WEB_MAX_WIDTH * 1.5}px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @media ${phone} {
    grid-template-columns: minmax(0, 1fr);
  }
`
