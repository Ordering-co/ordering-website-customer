import React, { useId, useState } from 'react'
import { useTheme } from 'styled-components'
import { useConfig } from '~components/contexts/ConfigContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { Radio, RadioGroup } from '~ui/src/design-system/components/Radio'
import { ORDER_TYPES, orderTypesAllowedFromConfigs } from '~/utils/orderTypes'
import { slotButtonOptions } from '~/utils/themeGroups'
import { locate } from './geo'
import { useStoreSelector } from './storeEntry'
import { brandWord, fill } from './text'
import { FinderActions, FinderBox, FinderField, FinderForm, FinderRow, FinderTitle } from './styles'

/**
 * "Find your {brand}": the box of the brand hero that takes the visitor to the stores. Delivery or Pickup (a segmented
 * radio group, only when the project allows both), an address or ZIP and "Find" (the submit of a form: with the field
 * empty it goes to the selector as well), and "Use my location", which asks the browser for the position only when it
 * is pressed. Everything leaves
 * through `useStoreSelector().open` (storeEntry.js): with the position, without it (no permission, no geolocation) or
 * with the text typed, the visitor always arrives at the selector.
 * @param {object} props
 * @param {string} props.brand the brand's name
 */
export const StoreFinder = ({ brand }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const selector = useStoreSelector()
  const titleId = useId()
  const [{ configs }] = useConfig()
  // Delivery and Pickup, the ones the project allows: with one the group is not shown and that one is used, with none the
  // finder goes without `order_type`. The configs come from the context on the server and in the browser: same first render.
  const allowed = orderTypesAllowedFromConfigs(configs)
  const types = [['delivery', ORDER_TYPES.DELIVERY], ['pickup', ORDER_TYPES.PICKUP]].filter(([, id]) => allowed.includes(id)).map(([name]) => name)
  const [chosen, setChosen] = useState('delivery')
  const orderType = types.includes(chosen) ? chosen : types[0]
  const [address, setAddress] = useState('')
  const [locating, setLocating] = useState(false)

  const submit = (event) => {
    event.preventDefault()
    selector.open({ orderType, address: address.trim() })
  }
  const findNearMe = async () => {
    setLocating(true)
    const location = await locate()
    // without a position the selector is still where the visitor goes: the page there asks for an address
    selector.open({ orderType, location: location || undefined })
  }

  return (
    <FinderBox role='search' aria-labelledby={titleId} data-franchise-finder=''>
      <FinderTitle id={titleId}>{fill(t('LANDING_FIND_YOUR_BRAND', 'Find your _brand_'), { brand: brandWord(t, brand) })}</FinderTitle>
      {types.length > 1 && (
        <RadioGroup
          segmented
          value={orderType}
          onValueChange={setChosen}
          aria-label={t('LANDING_ORDER_CHOICE', 'How do you want your order?')}
        >
          <Radio appearance='segment' value='delivery' label={t('DELIVERY', 'Delivery')} />
          <Radio appearance='segment' value='pickup' label={t('PICKUP', 'Pickup')} />
        </RadioGroup>
      )}
      <FinderForm onSubmit={submit} noValidate>
        <FinderRow>
          <FinderField>
            <Input
              name='address'
              type='text'
              autoComplete='street-address'
              enterKeyHint='search'
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              aria-label={t('LANDING_FINDER_ADDRESS', 'Enter your address or ZIP')}
              placeholder={t('LANDING_FINDER_ADDRESS', 'Enter your address or ZIP')}
            />
          </FinderField>
          {/* components.home_hero.slots.search: the hero's search action */}
          <Button type='submit' {...slotButtonOptions(theme, 'home_hero', 'search', { size: 'lg' })}>{t('LANDING_FINDER_FIND', 'Find')}</Button>
        </FinderRow>
      </FinderForm>
      <FinderActions>
        <Button type='button' appearance='outline' color='neutral' loading={locating} onClick={findNearMe}>
          <Icon name='mapMarker' />
          {t('LANDING_USE_MY_LOCATION', 'Use my location')}
        </Button>
      </FinderActions>
    </FinderBox>
  )
}
