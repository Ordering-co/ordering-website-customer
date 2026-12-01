import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { BusinessContainer } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/styles'
import { WrapperMap as ListMap } from '~ui/src/components/BusinessesMap/styles'
import { Map as InfoMap } from '~ui/src/components/BusinessInformation/styles'
import { AddressFormContainer, FormControl, FormFields, WrapperMap as FormMap } from '~ui/src/components/AddressForm/styles'
import { buildAppTheme } from '~/utils/appTheme'
import { THEME_ENVELOPES } from '~ui/src/design-system/preview/themes'

window.mountMaps = ({ themeId, surface }) => {
  const theme = buildAppTheme(null, structuredClone(THEME_ENVELOPES[themeId]))
  const root = document.body.appendChild(document.createElement('main'))
  const scene = surface === 'list'
    ? <BusinessContainer><ListMap data-testid='map'><div>map</div></ListMap></BusinessContainer>
    : surface === 'info'
      ? <DialogOverlay open onClose={() => {}} title='Information'><InfoMap data-testid='map'><div>map</div></InfoMap></DialogOverlay>
      : (
      <DialogOverlay open onClose={() => {}} title='Address'>
        <AddressFormContainer><FormControl><FormFields><FormMap data-testid='map'><div>map</div></FormMap></FormFields></FormControl></AddressFormContainer>
      </DialogOverlay>
        )
  createRoot(root).render(<ThemeProvider theme={theme}>{scene}</ThemeProvider>)
}
