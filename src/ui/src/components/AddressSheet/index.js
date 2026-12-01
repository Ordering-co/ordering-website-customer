import React, { useEffect, useRef, useState } from 'react'
import loadable from '@loadable/component'
import { useTheme } from 'styled-components'

import { AddressForm as AddressFormController } from '~components/components/AddressForm'
import { AddressList as AddressListController } from '~components/components/AddressList'
import { AutocompleteInput as GoogleAutocompleteInput } from '~components/components/GoogleAutocompleteInput'
import { GpsButton } from '~components/components/GpsButton'
import { useConfig } from '~components/contexts/ConfigContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSession } from '~components/contexts/SessionContext'

import { DialogOverlay, SheetOverlay } from '~ui/src/components/Overlay/overlays'
import { Button } from '~ui/src/design-system/components/Button'
import { MenuItemButton } from '~ui/src/design-system/components/ButtonAppearances'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { SdkField } from '~ui/src/design-system/components/SdkField'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { customerModeId } from './useAddressGate'
import { getFormApiFeedback } from '~/utils/formApiFeedback'
import { reverseGeocodeMapbox } from '~/utils/mapboxReverseGeocode'
import { themeVisible } from '~/utils/themeVisibility'

import {
  SheetBody,
  SearchArea,
  SuggestionList,
  RowContent,
  RowText,
  GroupTitle,
  Hint,
  Problem,
  SavedGroup
} from './styles'
import { lazyRetry } from '../../../../components/LazyRetry'

// The complete form (map, notes, tag) for a project that asks more of an address than the sheet does
const AddressFormFull = loadable(() => lazyRetry(() => import('~ui/src/components/AddressForm')).then((m) => m.AddressForm))

// From this width the sheet is a dialog in the middle (a bottom sheet is the phone's)
const WIDE_FROM = 768
// the wait after a key before Mapbox is asked
const SUGGEST_DELAY_MS = 250
// how long the field is waited for when it opens: 30 tries, 50 ms apart
const FOCUS_TRIES = 30
const FOCUS_RETRY_MS = 50
// the order types that are delivered (1 delivery, 7 catering delivery); any other is picked up
const DELIVERED_TYPES = [1, 7]

// ---------------------------------------------------------------------------
// The row that asks for the device's location: Google's GpsButton controller, or the browser's with Mapbox
// ---------------------------------------------------------------------------
const LocationRow = ({ loading, disabled, onClick, label }) => (
  <MenuItemButton data-doc-control='address-sheet-use-location' disabled={disabled || loading} aria-busy={loading || undefined} onClick={onClick}>
    <RowContent>
      <Icon name={loading ? 'loaderCircle' : 'mapMarker'} aria-hidden />
      <RowText><b>{label}</b></RowText>
    </RowContent>
  </MenuItemButton>
)

// GpsButton hands its UI the device's state: the row is that state's face
const GpsRowUI = ({ handleGPS, isLoading, googleReady, disabled, label }) => (
  <LocationRow loading={isLoading} disabled={disabled || !googleReady} onClick={handleGPS} label={label} />
)

const UseLocation = ({ apiKey, useMapbox, mapboxToken, languageCode, disabled, onAddress, onProblem }) => {
  const [, t] = useLanguage()
  const [locating, setLocating] = useState(false)
  const label = t('USE_CURRENT_LOCATION', 'Use my current location')

  if (useMapbox) {
    if (typeof navigator === 'undefined' || !navigator.geolocation || !mapboxToken) return null
    const locate = () => {
      setLocating(true)
      navigator.geolocation.getCurrentPosition(
        async ({ coords }) => {
          try {
            const found = await reverseGeocodeMapbox({ lat: coords.latitude, lng: coords.longitude }, { token: mapboxToken, language: languageCode })
            if (found) onAddress(found)
            else onProblem(t('ERROR_NOT_FOUND_ADDRESS', 'Error, address not found'))
          } catch (error) {
            onProblem(t('LOCATION_UNAVAILABLE', 'We couldn\'t get your location. Type your address instead.'))
          } finally {
            setLocating(false)
          }
        },
        (error) => {
          setLocating(false)
          onProblem(error?.code === 1
            ? t('LOCATION_PERMISSION_DENIED', 'Location access is blocked. Type your address or allow location in your browser settings.')
            : t('LOCATION_UNAVAILABLE', 'We couldn\'t get your location. Type your address instead.'))
        },
        { timeout: 10000, enableHighAccuracy: true }
      )
    }
    return <LocationRow loading={locating} disabled={disabled} onClick={locate} label={label} />
  }

  return (
    <GpsButton
      apiKey={apiKey}
      onAddress={onAddress}
      onError={(key) => onProblem(t(key, key === 'ERROR_NOT_FOUND_ADDRESS' ? 'Error, address not found' : 'Error to get result with gps button'))}
      disabled={disabled}
      label={label}
      UIComponent={GpsRowUI}
    />
  )
}

// ---------------------------------------------------------------------------
// The addresses the customer saved: the AddressList controller picks one as the order's address
// ---------------------------------------------------------------------------
const SavedAddressesUI = ({ addressList, actionStatus, handleSetDefault, disabled, onPicked }) => {
  const [, t] = useLanguage()
  const [busyId, setBusyId] = useState(null)
  const addresses = addressList?.addresses || []
  if (addressList?.loading || addresses.length === 0) return null

  const pick = async (address) => {
    setBusyId(address.id)
    await handleSetDefault(address)
    setBusyId(null)
    onPicked(address)
  }

  return (
    <SavedGroup data-doc-section='address-sheet-saved'>
      <GroupTitle>{t('SAVED_ADDRESSES', 'Your saved addresses')}</GroupTitle>
      <SuggestionList>
        {addresses.map((address) => (
          <li key={address.id}>
            <MenuItemButton disabled={disabled || busyId != null} aria-busy={busyId === address.id || undefined} onClick={() => pick(address)}>
              <RowContent>
                <Icon name='mapMarker' aria-hidden />
                <RowText>
                  <b>{address.address}</b>
                  {address.address_notes && <span>{address.address_notes}</span>}
                </RowText>
              </RowContent>
            </MenuItemButton>
          </li>
        ))}
      </SuggestionList>
      {actionStatus?.error && <Hint role='alert'>{t('TRY_AGAIN', 'Please try again')}</Hint>}
    </SavedGroup>
  )
}

// ---------------------------------------------------------------------------
// The search: the field with its suggestions, the location row and the saved addresses
// ---------------------------------------------------------------------------
const AddressSearchUI = (props) => {
  const {
    formState,
    saveAddress,
    getSuggestedResult,
    mapBoxSuggests,
    retrieveSuggestResult,
    searchRef,
    onShowForm,
    onSelected
  } = props
  const [{ configs }] = useConfig()
  const [{ auth }] = useSession()
  const [languageState, t] = useLanguage()
  const theme = useTheme()
  const [query, setQuery] = useState('')
  const [problem, setProblem] = useState(null)
  const timer = useRef(null)
  const { width } = useWindowSize()

  const googleKey = configs?.google_maps_api_key?.value
  const mapboxToken = configs?.map_box_token?.value
  const useMapbox = configs?.use_alternative_to_google_maps?.value === '1'
  const showGps = themeVisible(theme, 'address.gps_button')
  const saving = !!formState?.loading
  const feedback = !saving && formState?.error
    ? getFormApiFeedback(t, { error: true, result: formState.error }, { fields: [] })
    : null

  useEffect(() => () => clearTimeout(timer.current), [])

  const choose = (address) => {
    setProblem(null)
    return saveAddress(address)
  }

  const type = (text) => {
    setQuery(text)
    setProblem(null)
    clearTimeout(timer.current)
    if (useMapbox && text.trim().length > 1) {
      timer.current = setTimeout(() => getSuggestedResult(text), SUGGEST_DELAY_MS)
    }
  }

  const label = t('ADDRESS_SHEET_FIELD_LABEL', 'Type your address')
  const placeholder = t('ADDRESS_SHEET_FIELD_PLACEHOLDER', 'Street and number')
  const fieldId = 'address-sheet-field'
  const suggestions = useMapbox && query.trim().length > 1 ? (mapBoxSuggests || []) : []

  return (
    <SheetBody data-doc-section='address-sheet' $tall={!useMapbox && width < WIDE_FROM}>
      <SearchArea data-doc-control='address-sheet-search'>
        {useMapbox
          ? (
            <>
              <Input
                id={fieldId}
                ref={searchRef}
                type='text'
                value={query}
                aria-label={label}
                placeholder={placeholder}
                autoComplete='off'
                enterKeyHint='search'
                prefix={<Icon name='search' aria-hidden />}
                disabled={saving}
                onChange={(e) => type(e.target.value)}
              />
              {suggestions.length > 0 && (
                <SuggestionList role='group' aria-label={t('ADDRESS_SUGGESTIONS', 'Address suggestions')}>
                  {suggestions.map((suggest) => (
                    <li key={suggest.mapbox_id}>
                      <MenuItemButton
                        disabled={saving}
                        onClick={() => retrieveSuggestResult(suggest.mapbox_id, choose)}
                      >
                        <RowContent>
                          <Icon name='locationPin' aria-hidden />
                          <RowText><b>{suggest.full_address || suggest.name}</b></RowText>
                        </RowContent>
                      </MenuItemButton>
                    </li>
                  ))}
                </SuggestionList>
              )}
            </>
            )
          : (
            <SdkField id={fieldId} label={label}>
              {(field) => (
                <GoogleAutocompleteInput
                  {...field}
                  name='address'
                  apiKey={googleKey}
                  placeholder={placeholder}
                  enterKeyHint='search'
                  countryCode={configs?.country_autocomplete?.value || '*'}
                  childRef={(node) => { if (searchRef) searchRef.current = node }}
                  onChange={(e) => type(e.target.value)}
                  onChangeAddress={choose}
                  disabled={saving}
                />
              )}
            </SdkField>
            )}
      </SearchArea>

      {saving && <Hint role='status'>{t('SAVING_ADDRESS', 'Saving your address…')}</Hint>}

      {(feedback?.message || problem) && (
        <Problem role='alert' data-doc-state='address-sheet-problem'>
          <p>{problem || feedback.message}</p>
          {/* a project that asks more of an address (a number, a zip code) is served by the complete form */}
          {feedback?.message && (
            <Button appearance='outline' color='neutral' size='sm' onClick={onShowForm}>
              {t('ADDRESS_SHEET_MORE_DETAILS', 'Enter the full address')}
            </Button>
          )}
        </Problem>
      )}

      {showGps && (
        <UseLocation
          apiKey={googleKey}
          useMapbox={useMapbox}
          mapboxToken={mapboxToken}
          languageCode={languageState?.language?.code?.slice?.(0, 2)}
          disabled={saving}
          onAddress={choose}
          onProblem={setProblem}
        />
      )}

      {auth && (
        <AddressListController
          changeOrderAddressWithDefault
          userId={customerModeId()}
          disabled={saving}
          onPicked={onSelected}
          UIComponent={SavedAddressesUI}
        />
      )}
    </SheetBody>
  )
}

/**
 * Where the order goes: a sheet from the bottom on a phone, a dialog from 768 px. The customer types an address
 * (suggestions), uses the device's location or, with a session, picks a saved one. The address is kept in the order
 * as the address modal of the home did (the AddressForm controller: a guest is created on save, a signed-in
 * customer's address is stored and selected) and `onSelected(address)` is called with it. Without a session the
 * title is the question, never "Guest". A project whose address needs more fields is served by the complete form,
 * one press away.
 */
const AddressSheet = ({ open, onClose, onSelected }) => {
  const [, t] = useLanguage()
  const [{ auth }] = useSession()
  const [orderState] = useOrder()
  const { width } = useWindowSize()
  const searchRef = useRef(null)
  const [full, setFull] = useState(false)

  useEffect(() => { if (!open) setFull(false) }, [open])

  // The field takes the focus when the sheet opens. Google's input does not exist yet when the layer asks for its
  // `initialFocus` (the SDK mounts it later), so the focus is asked again until the field is there.
  useEffect(() => {
    if (!open || full) return undefined
    let tries = 0
    let timer
    const focusField = () => {
      const node = searchRef.current
      if (node && typeof node.focus === 'function') {
        if (document.activeElement !== node) node.focus({ preventScroll: true })
        return
      }
      if (tries++ < FOCUS_TRIES) timer = setTimeout(focusField, FOCUS_RETRY_MS)
    }
    timer = setTimeout(focusField, 0)
    return () => clearTimeout(timer)
  }, [open, full])

  const type = orderState?.options?.type
  const picksUp = type != null && !DELIVERED_TYPES.includes(type)
  const title = picksUp
    ? t('ADDRESS_SHEET_TITLE_PICKUP', 'Where are you picking up from?')
    : t('ADDRESS_SHEET_TITLE', 'Where do you get your order?')

  const selected = (address) => {
    onSelected?.(address)
  }

  const Overlay = width >= WIDE_FROM ? DialogOverlay : SheetOverlay
  const overlayProps = width >= WIDE_FROM ? { size: 'sm' } : {}

  return (
    <Overlay open={!!open} onClose={onClose} title={title} initialFocus={searchRef} {...overlayProps}>
      {full
        ? (
          <AddressFormFull
            useValidationFileds
            createGuestOnSave={!auth}
            onSaveAddress={selected}
            onCancel={() => setFull(false)}
          />
          )
        : (
          <AddressFormController
            isSelectedAfterAdd
            createGuestOnSave={!auth}
            onSaveAddress={selected}
            searchRef={searchRef}
            onShowForm={() => setFull(true)}
            onSelected={selected}
            UIComponent={AddressSearchUI}
          />
          )}
    </Overlay>
  )
}

export default AddressSheet
