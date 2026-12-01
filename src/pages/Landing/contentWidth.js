import { pageMaxWidth } from '~/utils/themeTokens'

// The READABLE MEASURE of the home pages, in `rem` (the root's size, which no web font changes): the width the proportions of a
// design (a panel's share, a line of text) are taken from. It is not the width of the page: that is the theme's `Page width`
// (`PAGE_WIDTH` below), which the header, the footer and the bands of every design share.
// It was `120ch`, a unit of the body's font: the centered column moved in x when the font arrived (14 px in the default theme, 63 px in
// grill), a jump the server's markup (painted at once, in the fallback font) could not avoid. 60rem is what 120ch measured in the
// default theme's body font (962 px at 16 px a rem).
export const CONTENT_WIDTH = '60rem'

// The widest the content of every page grows, as a styled-components interpolation: the theme's `Page width` setting
// (`pageMaxWidth`). The header, the bands of every design, the footer and the inner pages put their content in a column of this
// width inside a band with the page's gutter as side padding, so their edges are the same whatever the page.
export const PAGE_WIDTH = ({ theme }) => pageMaxWidth(theme)
