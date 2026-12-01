import React, { useState } from 'react'
import { Plate, PlateImage, PlateName, PlateNameText } from './logoPlateStyles'

/**
 * A store's logo on a plate of its own: the plate has its own background, padding, line and radius, so a logo
 * whose file brings a background (a JPEG on black, a white square) reads as a mark set on purpose and never as a
 * dark box of the image's size. Without a logo, or when its file does not load, the plate holds the name.
 * The logo is fitted, never stretched, in the box of `components.header` (`kind`: `header`, the small mark of a bar,
 * or `screen`, the larger one of a page); its name is the plate's accessible name.
 * @param {object} props
 * @param {string} [props.logo] URL of the logo
 * @param {string} props.name the store's (or the site's) name
 * @param {'header'|'screen'} [props.kind]
 * @param {string} [props.background] theme surface suitable for this image
 */
export const LogoPlate = ({ logo, name, kind = 'screen', background, ...rest }) => {
  const [failed, setFailed] = useState(false)
  const showLogo = !!logo && !failed
  // a plate is a box of its own only where the logo needs one (`data-logo-plate`, the themed logo's); otherwise the mark or
  // the name sits flat on the page, so it starts on the edge of its column (a box's padding would inset it)
  return (
    <Plate {...rest} $kind={kind} $named={!showLogo} $flat={!rest['data-logo-plate']} $background={showLogo ? background : undefined}>
      {showLogo
        ? <PlateImage src={logo} alt={name} $kind={kind} onError={() => setFailed(true)} />
        : <PlateName><PlateNameText>{name}</PlateNameText></PlateName>}
    </Plate>
  )
}
