import React from 'react'
import { useConfig } from '~components/contexts/ConfigContext'
import { useOrder } from '~components/contexts/OrderContext'
import { Locations } from '~ui/src/components/Locations'
import { MapFull, MapPane } from '../searchStyles'

/**
 * The stores of the results on the map (the web's own `Locations`): a pin opens its store. On a phone the map takes the place
 * of the list (`full`); from the wide cut it is a pane beside it.
 */
export const MapView = ({ m, full }) => {
  const [orderState] = useOrder()
  const [{ configs }] = useConfig()
  const fallback = {
    lat: configs?.location_default_latitude?.value ? Number(configs.location_default_latitude.value) : 40.7744146,
    lng: configs?.location_default_longitude?.value ? Number(configs.location_default_longitude.value) : -73.9678064
  }
  const Frame = full ? MapFull : MapPane
  return (
    <Frame data-doc-section='business-search-map'>
      <Locations
        businessList={m.view.entries.map((entry) => entry.business)}
        userLocation={orderState?.options?.address?.location || m.customLocation || fallback}
        onBusinessClick={m.onBusinessClick}
        listenLocations
      />
    </Frame>
  )
}
