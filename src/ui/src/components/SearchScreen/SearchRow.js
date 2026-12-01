import React from 'react'
import { useTheme } from 'styled-components'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Marked } from '~ui/src/components/BusinessListingSearch/parts/SearchField'
import { entityLogo } from '~/utils/siteBranding'
import { Row } from './styles'

/** The content of a row of the search (the full screens and the dropdown): what it is (a thumbnail or an icon), its
 *  name with the typed `term` marked and a line under it. `mark={false}` leaves the name as it is (a recent search).
 *  `storeLogo`: `image` is a store's logo, with its `imageDark` (logo_dark): the file for the row's surface, the other
 *  one on a plate; a dish's photo is never plated. */
export const SearchRow = ({ image, imageDark, storeLogo, icon = 'search', label, sub, term, mark = true }) => {
  const theme = useTheme()
  const logo = storeLogo ? entityLogo(theme, { logo: image, logo_dark: imageDark }) : { src: image, plate: null }
  return (
    <Row>
      {logo.src
        ? <span className='lead' data-logo-plate={logo.plate || undefined} style={{ backgroundImage: `url("${String(logo.src).replace(/["\\\n]/g, '')}")` }} aria-hidden='true' />
        : <span className='lead' aria-hidden='true'><Icon name={icon} /></span>}
      <span className='text'>
        {mark ? <Marked text={label} term={term} /> : label}
        {sub && <small>{sub}</small>}
      </span>
    </Row>
  )
}
