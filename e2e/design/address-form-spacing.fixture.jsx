import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import {
  AddressFormContainer, FormControl, FormFields, FormActions, FormAction, FieldCell, AddressWrap, WrapAddressInput,
  AddressTagSection, AddressTagsDivider, WrapperMap
} from '~ui/src/components/AddressForm/styles'
import { LabeledField } from '~ui/src/styles/Field'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Input } from '~ui/src/design-system/components/Input'
import { SdkField } from '~ui/src/design-system/components/SdkField'
import { Textarea } from '~ui/src/design-system/components/Textarea'
import { buildAppTheme } from '~/utils/appTheme'
import { THEME_ENVELOPES } from '~ui/src/design-system/preview/themes'

// the controls of the address form in the order and with the shared styles of AddressForm/index.js (the
// Google field in its SdkField, the map under it, the number and the postal code, the notes, the labels, the save),
// without the SDKs: the input of Google Places is a plain input and the map a block. `data-probe` names each control.
const probe = (name) => ({ 'data-probe': name })

window.mountAddressForm = ({ themeId, rtl, labelsAbove }) => {
  const envelope = structuredClone(THEME_ENVELOPES[themeId])
  if (labelsAbove) {
    envelope.values.components.field ??= {}
    envelope.values.components.field.base = { ...envelope.values.components.field.base, label_position: 'above' }
  }
  const theme = { ...buildAppTheme(null, envelope), rtl }
  document.documentElement.setAttribute('dir', rtl ? 'rtl' : 'ltr')
  const root = document.body.appendChild(document.createElement('main'))
  createRoot(root).render(
    <ThemeProvider theme={theme}>
      <DialogOverlay open onClose={() => {}} title='Add address'>
        <AddressFormContainer className='address-form'>
          <FormControl>
            <FormFields>
              <LabeledField className='address-field' label='Address' htmlFor='f-address'>
                <AddressWrap className='google-control'>
                  <WrapAddressInput $noGps>
                    <SdkField id='f-address'>
                      {(field) => <input {...field} {...probe('address')} name='address' placeholder='Address' />}
                    </SdkField>
                  </WrapAddressInput>
                </AddressWrap>
              </LabeledField>
              <WrapperMap {...probe('map')}><div>map</div></WrapperMap>
              <LabeledField label='Unit' htmlFor='f-unit'>
                <FieldCell className='internal_number'><Input id='f-unit' name='internal_number' placeholder='Unit' {...probe('unit')} /></FieldCell>
              </LabeledField>
              <LabeledField label='Floor' htmlFor='f-floor'>
                <FieldCell className='zipcode'><Input id='f-floor' name='zipcode' placeholder='Floor' {...probe('floor')} /></FieldCell>
              </LabeledField>
              <LabeledField label='Address Notes' htmlFor='f-notes'>
                <FieldCell className='address_notes'><Textarea id='f-notes' name='address_notes' rows={3} placeholder='Address Notes' {...probe('notes')} /></FieldCell>
              </LabeledField>
              <AddressTagsDivider {...probe('labels-title')}><p>Address labels</p></AddressTagsDivider>
              <AddressTagSection {...probe('labels')}>
                <Chip title='Home' selected>Home</Chip>
                <Chip title='Office'>Office</Chip>
                <Chip title='Other'>Other</Chip>
              </AddressTagSection>
              <FormActions>
                <FormAction><Button type='submit' color='primary' size='md' fullWidth {...probe('save')}>Add address</Button></FormAction>
              </FormActions>
            </FormFields>
          </FormControl>
        </AddressFormContainer>
      </DialogOverlay>
    </ThemeProvider>
  )
}
