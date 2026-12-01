import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { themeBorderStyle, themeBorderWidth, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { themeLogoBoxCss } from '~ui/src/styles/Logo'

// The plate: the page's own surface around the mark, with room on every side. It does not stretch with its row. Flat (`$flat`: the logo
// needs no plate of its own), it has no box: the mark starts on the edge of its column.
export const Plate = styled.div`
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: flex-start;
  max-width: 100%;
  padding: ${({ theme, $named }) => themeSpace(theme, $named ? 'md' : 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
  background: ${({ theme, $background }) => $background || themeColor(theme, 'surface')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  border: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  ${({ $flat }) => $flat && css`
    padding: 0;
    background: transparent;
    border-color: transparent;
    border-radius: 0;
  `}
`

// The logo, fitted in the logo box of the theme; its own corners follow the plate's, one level smaller
export const PlateImage = styled.img`
  display: block;
  ${({ theme, $kind }) => themeLogoBoxCss(theme, $kind)}
  /* a logo wider than its box is fitted by height: the mark starts at the box's edge, where its column does, not centered in it */
  object-position: left center;
  &:dir(rtl) { object-position: right center; }
  border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
`

// The plate sits inside the header's link, and a link underlines what it holds (the theme's `always` underline): the name is an
// atomic inline box (an inline-block) inside the plate's own block, which the underline does not enter, so the plate reads as a
// mark and not as underlined text. The link's focus ring and hover feedback are the button's, untouched.
export const PlateName = styled.span`
  display: block;
  min-width: 0;
  text-align: center;
  ${({ theme }) => themeText(theme, 'h4')}
`

export const PlateNameText = styled.span`
  display: inline-block;
  max-width: 100%;
  vertical-align: top;
  overflow-wrap: anywhere;
`
