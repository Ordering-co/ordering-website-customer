// The width of the window of sign in and sign up on a desktop (implementation notes, A refined); on a phone the dialog fills the
// screen. A tiny module apart: the header and the other openers import it without loading the forms .
// TOKEN-GAP: no modal size is 440 px (`sm` is the theme's 500), so the window carries its own width.
// A number: DialogContent reads it as pixels (a CSS string would be a literal of the screens that import it).
export const AUTH_WINDOW_WIDTH = 440
