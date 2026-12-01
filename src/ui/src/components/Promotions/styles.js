import React from 'react'
import styled, { css } from 'styled-components'
import { headingText, themeMedia, themePart, themeSpace, blockStill } from '~/utils/themeTokens'
import { ACCOUNT_PAGE, pageContainerRules, pageTitleRules } from '~ui/src/styles/Page'
import { getThemeCss, getThemeMobileCss } from '~/utils/themeCss'

// The card of an offer (components.offer_card): its props and
// their changes on a phone (platforms.mobile_web, below 576px), as CSS
const offerPart = (theme, map) => themePart(theme, 'offer_card', map)
const offerBase = (theme) => getThemeCss(theme, 'offer_card').base
const offerMobile = (theme) => getThemeMobileCss(theme, 'offer_card')?.base || {}
const squareRules = (size) => `width: ${size}; min-width: ${size}; height: ${size}; min-height: ${size};`

// A declaration of a space of the theme (tokens.space)
const spaceRule = (theme, prop, level) => `${prop}: ${themeSpace(theme, level)};`

export const PromotionsContainer = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  align-items: center;
  margin: 0 auto;
  padding: 0 ${props => themeSpace(props.theme, 'lg')};
  box-sizing: border-box;

  > h1 {
    margin-top: 0px;
    ${props => blockStill(props.theme)}
  }

  @media (min-width: 993px){
    width: 70%;
    padding: 0px;
  }

  @media (min-width: 1200px){
    > h1 {
      ${props => headingText(props.theme, 'h1')}
    }
  }
  /* the box of the account pages; the offers apart */
  ${props => pageContainerRules(props.theme, ACCOUNT_PAGE)}
  ${props => blockStill(props.theme)}
`

export const PromotionTitle = styled.h1`
  align-self: flex-start;
  /* the title of the account pages, one gap above the content */
  ${props => pageTitleRules(props.theme)}
  ${props => blockStill(props.theme)}
`

export const SearchBarContainer = styled.div`
  display: flex;
  width: 100%;
  justify-content: flex-start;
  /* a section of the page, the sections' xl from the offers */
  ${props => spaceRule(props.theme, 'margin-bottom', 'xl')}

  .search-bar {
    justify-content: flex-start;

    /* Layout-only override. The "Search promotion" field uses the canonical
       SearchBar look; focus/hover states are inherited from the base
       SearchBar (src/ui/src/components/SearchBar/styles.js). */
    .search-field {
      width: 100%;
    }
    ${props => blockStill(props.theme)}
  }

  ${props => blockStill(props.theme)}
`

const BusinessLogoStyled = styled.div`
  width: ${({ theme }) => themeMedia(theme, '3xs')};
  height: ${({ theme }) => themeMedia(theme, '3xs')};
  box-sizing: border-box;
  position: relative;
  background-repeat: no-repeat;
  background-size: cover;
  object-fit: cover;
  background-position: center;
  min-height: ${({ theme }) => themeMedia(theme, '3xs')};

  /* this same box doubles as a business logo (the offer's "available
     businesses" list, isLogo): a logo mark is never cropped (contain, not
     cover), unlike the offer's own promotional image above */
  ${({ isLogo }) => isLogo && css`
    background-size: contain;
    object-fit: contain;
  `}

  /* an image is not a control, no hover (its shadow in every state) */
  /* the offer's image in the modal, the theme's md over the
     expiry */
  ${({ fromModal, theme }) => fromModal && spaceRule(theme, 'margin-bottom', 'md')}

  @media (min-width: 481px){
    ${({ isCustomerMode }) => isCustomerMode && css`
      width: 100%;
      height: 100%;
    `}
  }
  /* offer_card's image: image_size (mobile_web below 576px),
     modal_image_size in the offer's modal, image_radius and image_shadow */
  ${({ theme, fromModal, isCustomerMode }) => css`
    ${offerPart(theme, { 'border-radius': 'base.image_radius', 'box-shadow': 'base.image_shadow' })}
    ${fromModal
      ? squareRules(offerBase(theme).modal_image_size)
      : !isCustomerMode && css`
        @media (max-width: 575px) {
          ${squareRules(offerMobile(theme).image_size ?? offerBase(theme).image_size)}
        }
        @media (min-width: 576px) {
          ${squareRules(offerBase(theme).image_size)}
        }
      `}
    ${fromModal && css`
      @media (min-width: 481px) {
        ${squareRules(offerBase(theme).modal_image_size)}
      }
    `}
  `}
  ${props => blockStill(props.theme)}
`

export const BusinessLogo = (props) => {
  const style = {}
  if (props.bgimage) {
    style.backgroundImage = `url("${props.bgimage}")`
  }

  return (
    <BusinessLogoStyled {...props} style={style}>
      {props.children}
    </BusinessLogoStyled>
  )
}
