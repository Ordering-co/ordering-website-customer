import { HeroLocationButton } from '~ui/src/design-system/components/ButtonAppearances'
import React from 'react'
import styled, { css } from 'styled-components'
import { themeLogoBoxCss } from '~ui/src/styles/Logo'
import { themeColor, withAlpha } from '~/utils/themeColors'
import { themePart, themeSpace, headingText, themeText } from '~/utils/themeTokens'
import { getThemeCss, getThemeMobileCss } from '~/utils/themeCss'
import { sectionTitleTextCss } from '~ui/src/styles/SectionHeader'
import { srOnlyCss, MOBILE_FIELD_MIN_TEXT } from '~ui/src/styles/Rules'

/* The props of the hero (components.home_hero.base) and their changes below
   MOBILE_WEB_MAX_WIDTH (platforms.mobile_web), as CSS (their view) */
const heroBase = (theme) => getThemeCss(theme, 'home_hero').base
const heroMobile = (theme) => getThemeMobileCss(theme, 'home_hero')?.base || {}

// the size the field's text has on a phone, as CSS (platforms.mobile_web, else home_hero.base.field_text)
const fieldTextSize = (theme) => ((heroMobile(theme).field_text || heroBase(theme).field_text).css.match(/font-size:\s*([^;]+);/) || [])[1] || MOBILE_FIELD_MIN_TEXT

// start | center | end → the flex alignment
const FLEX_ALIGN = { start: 'flex-start', center: 'center', end: 'flex-end' }
const TEXT_ALIGN = { start: 'start', center: 'center', end: 'end' }

// The photo's second veil: the theme's scrim color (tokens.color.overlay) from the top to the bottom, so the title
// reads over any photo on top of the store's own veil (home_hero.base.overlay). Its strength, as an alpha.
const SCRIM_TOP = 0.45
const SCRIM_BOTTOM = 0.6

/**
 * The title's text-shadow (home_hero.base.title_shadow, a shadow
 * of the theme: its offset, blur and color; null: none).
 */
export const heroTitleShadow = (theme) => {
  const shadow = heroBase(theme).title_shadow.css
  if (shadow === 'none') return 'text-shadow: none;'
  const [x, y, blur, , ...color] = shadow.split(' ')
  return `text-shadow: ${x} ${y} ${blur} ${color.join(' ')};`
}

/*
 * The banner: the photo (images.home_hero, the phone's images.home_hero_mobile) edge to edge under two veils, the
 * content centered in it. Its height is the theme's (min_height, or the screen's with fullscreen); without a photo
 * the banner is a band of the theme's primary color.
 */
export const HeroContainerStyled = styled.div`
  position: relative;
  isolation: isolate;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  overflow: hidden;
  /* its minimum height (home_hero.base.min_height) */
  min-height: ${({ theme }) => heroBase(theme).min_height};
  background-color: ${({ theme }) => themeColor(theme, 'primary')};

  ${({ bgimage }) => bgimage && css`
    background-repeat: no-repeat;
    background-size: cover;
    background-position: center 40%;
  `}

  @media (min-width: 567px) {
    ${({ isFullScreen, theme }) => isFullScreen && css`
      height: calc(100vh - var(--header-height, ${getThemeCss(theme, 'header').base.height}));
      height: calc(100dvh - var(--header-height, ${getThemeCss(theme, 'header').base.height})); /* dvh = visible viewport under mobile URL bars (vh fallback above) */
    `}
  }

  /* the store's veil, then the scrim: only over a photo */
  ${({ bgimage }) => bgimage && css`
    &::before,
    &::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
    }

    &::before {
      background-color: ${({ theme }) => heroBase(theme).overlay};
    }

    &::after {
      background: linear-gradient(
        to bottom,
        ${({ theme }) => withAlpha(themeColor(theme, 'overlay'), SCRIM_TOP)},
        ${({ theme }) => withAlpha(themeColor(theme, 'overlay'), SCRIM_BOTTOM)}
      );
    }
  `}

  & > * {
    position: relative;
    z-index: 2;
  }
`

export const HeroContainer = (props) => {
  const style = props.bgimage ? { backgroundImage: `url("${props.bgimage}")` } : undefined

  return (
    <HeroContainerStyled {...props} style={style}>
      {props.children}
    </HeroContainerStyled>
  )
}

export const ContentWrapper = styled.div`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
  width: 100%;
  min-height: inherit;
  /* its sides (home_hero.base.padding_x) at every width; the vertical room is the theme's */
  padding: ${({ theme }) => themeSpace(theme, 'xxl')} ${({ theme }) => heroBase(theme).padding_x};

  @media (min-width: 576px) {
    padding-block: ${({ theme }) => themeSpace(theme, 'xxxl')};
  }
`

/* The block of the hero's content, centered in the banner: as wide as the field may be (home_hero.base.field_max_width) */
export const HeroContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  width: 100%;
  max-width: ${({ theme }) => heroBase(theme).field_max_width};
  margin-inline: auto;
  /* its rows along the title's side (home_hero.base.content_align) */
  align-items: ${({ theme }) => FLEX_ALIGN[heroBase(theme).content_align]};
`

export const Title = styled.h1`
  align-self: stretch;
  margin: 0;
  text-wrap: balance;
  overflow-wrap: anywhere;
  ${props => headingText(props.theme, 'h1')}
  opacity: 1;
  ${props => themePart(props.theme, 'home_hero', { color: 'base.title_color', text: 'base.title' })}
  /* its shadow (title_shadow, also on the highlighted words),
     alignment (title_align) and the weight of the highlighted words
     (highlight_weight) */
  ${({ theme }) => css`
    ${heroTitleShadow(theme)}
    text-align: ${TEXT_ALIGN[heroBase(theme).title_align]};
    span.highlight {
      ${heroTitleShadow(theme)}
      font-weight: ${heroBase(theme).highlight_weight};
    }
  `}
  /* a band without a photo: the text over the primary fill is the theme's on_primary */
  ${({ $band, theme }) => $band && css`
    color: ${themeColor(theme, 'on_primary')};
  `}
  /* the theme hides it (visibility home.hero.title): read, not seen */
  ${({ $srOnly }) => $srOnly && srOnlyCss}
`

/* Delivery / Pickup, over the photo: the switch is a capsule with its own surface */
export const OrderTypeSlot = styled.div`
  display: flex;
  box-sizing: border-box;
  width: fit-content;
  max-width: 100%;
  min-width: 0;
  /* the tabs paint no box of their own here (capsule): over the photo the inactive one would be text on the picture.
     The slot is the field's card (home_hero.base.card_*), so both tabs read on the theme's surface */
  padding: ${({ theme }) => themeSpace(theme, 'xs')};
  ${({ theme }) => themePart(theme, 'home_hero', {
    background: 'base.card_background',
    'border-radius': 'base.card_radius',
    'box-shadow': 'base.card_shadow'
  })}
`

/* The field and its button: on a phone one under the other; from 768 px one bar, the field and the button joined in
   the field's card (home_hero.base.card_*) */
export const Bar = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  align-self: stretch;
  min-width: 0;

  @media (min-width: 768px) {
    flex-direction: row;
    align-items: stretch;
    /* the field and the button sit inside the card, one xs space from its edge and from each other: nothing is
       clipped, so the focus ring of either shows whole */
    gap: ${({ theme }) => themeSpace(theme, 'xs')};
    padding: ${({ theme }) => themeSpace(theme, 'xs')};
    ${({ theme }) => themePart(theme, 'home_hero', {
      background: 'base.card_background',
      'border-radius': 'base.card_radius',
      'box-shadow': 'base.card_shadow'
    })}
  }
`

export const BarField = styled.div`
  flex: 1;
  min-width: 0;
`

/* The slot of the search Button in the bar: the field's width and its own on a phone; from 768px it takes its own
   width, at least home_hero.base.search_min_width, and the Button fills it */
export const SearchAction = styled.div`
  display: flex;

  @media (min-width: 768px) {
    flex: 0 0 auto;
    min-width: ${props => heroBase(props.theme).search_min_width};
  }
`

export const HeroAddressLabel = styled.span`
  display: block;
  min-width: 0;
  position: relative;
  margin: 0;
  /* the help or the address wraps (implementation notes, B3): nothing in it is cut with an ellipsis */
  overflow-wrap: anywhere;
  color: ${props => heroBase(props.theme).field_text_color};
  ${props => (heroMobile(props.theme).field_text || heroBase(props.theme).field_text).css}
  /* a phone's field text is never under 16 px (iOS zooms below it) */
  @media (max-width: 575px) {
    font-size: max(${MOBILE_FIELD_MIN_TEXT}, ${props => fieldTextSize(props.theme)});
  }
  @media (min-width: 576px) {
    ${props => heroBase(props.theme).field_text.css}
  }
`

// what the field says above the address: whose address it is (delivery or pickup)
export const FieldCaption = styled.span`
  display: block;
  color: ${props => heroBase(props.theme).field_text_color};
  opacity: 0.75;
  ${({ theme }) => themeText(theme, 'caption')}
`

export const FieldText = styled.span`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
`

export const FieldChange = styled.span`
  flex-shrink: 0;
  margin-inline-start: ${({ theme }) => themeSpace(theme, 'md')};
  color: ${({ theme }) => themeColor(theme, 'primary_text')};
  ${({ theme }) => themeText(theme, 'label')}
`

/* The field itself: the piece that paints the card (components.home_hero.card_*) */
export const WrapInput = (props) => <HeroLocationButton {...props} heroWide />

/* Saved addresses of a signed-in customer, under the bar: chips that wrap */
export const SavedRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  align-self: stretch;
  justify-content: ${({ theme }) => FLEX_ALIGN[heroBase(theme).content_align]};
  min-width: 0;
`

/* On a phone, "Do you have an account?" and its button in one row under the banner */
export const AccountRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  box-sizing: border-box;
  padding: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => heroBase(theme).padding_x};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  color: ${({ theme }) => themeColor(theme, 'text')};

  p {
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
    ${({ theme }) => themeText(theme, 'body')}
  }

  @media (min-width: 576px) {
    display: none;
  }
`

export const SectionHeader = styled.h2`
  margin: 0;
  /* the title one xl over its buttons */
  margin-bottom: ${props => themeSpace(props.theme, 'xl')};
  width: 100%;
  /* a section title (components.section_header: text and color) */
  ${props => sectionTitleTextCss(props.theme, { level: 'h2' })}
`

export const LogoWrapper = styled.div`
  margin: 0 auto ${props => themeSpace(props.theme, 'lg')};
  align-self: stretch;
  display: flex;
  justify-content: center;
  img {
    width: 100%;
    object-fit: fill;
  }
  /* from 576px it heads the hero's content: over the title, on its side
     (home_hero.base.title_align) and lined up with it, one lg space apart */
  @media (min-width: 576px) {
    margin: 0 0 ${props => themeSpace(props.theme, 'lg')};
    justify-content: ${({ theme }) => FLEX_ALIGN[heroBase(theme).title_align]};
  }
  /* the logo is never stretched (T6): up to header.base.screen_logo_height tall, as wide as
     the image within the hero */
  ${({ theme }) => css`
    width: auto;
    max-width: 100%;

    img {
      ${themeLogoBoxCss(theme, 'hero')}
      /* the hero's own logo height (home_hero.base.logo_height) */
      max-height: ${heroBase(theme).logo_height};
    }
  `}
`

/* The site's own name, shown instead of a logo when the theme has none: the
   hero's own title text and color (home_hero.base.title / title_color). It
   wraps to two lines before it is cut (title= in index.js keeps the whole
   name); the flex item already shrinks to the hero's width, so a long name
   never breaks the layout. */
export const LogoName = styled.span`
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  max-width: 100%;
  overflow: hidden;
  overflow-wrap: anywhere;
  ${props => themePart(props.theme, 'home_hero', { color: 'base.title_color', text: 'base.title' })}
`
