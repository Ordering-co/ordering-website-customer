import React, { useEffect, useRef } from 'react'
import { useTheme } from 'styled-components'
import { useGoogleMaps } from '~components/hooks/useGoogleMaps'
import { themeColor } from '~/utils/themeColors'

/* The map of `map_list`: Google Maps with a pin for each saved address. The pins are the list's rows seen on a map: the
   row under the pointer or the focus lights its pin, and pressing a pin hands its row back (onSelectPin). The keyboard's
   way to every address is the list; the pin is the pointer's. Loaded only when this design draws a map, so the SDK is
   never fetched for the refined list. */

// the pin's circle, in px of the map's canvas (not a layout size): the one in use of the list grows
const PIN_SCALE = 11
const PIN_SCALE_LIT = 15
const PIN_STROKE = 3
// the zoom a single pin is shown at (a street)
const SINGLE_ZOOM = 16

const pinIcon = (maps, theme, lit) => ({
  path: maps.SymbolPath.CIRCLE,
  scale: lit ? PIN_SCALE_LIT : PIN_SCALE,
  fillColor: lit ? themeColor(theme, 'primary') : themeColor(theme, 'surface'),
  fillOpacity: 1,
  strokeColor: lit ? themeColor(theme, 'surface') : themeColor(theme, 'primary'),
  strokeWeight: PIN_STROKE
})

export const AddressesMap = ({ apiKey, pins, activeId, hoverId, onSelectPin, onHoverPin, label }) => {
  const theme = useTheme()
  const [ready] = useGoogleMaps(apiKey)
  const canvas = useRef(null)
  const map = useRef(null)
  const markers = useRef(new Map())
  // the callbacks change with every render of the list; the markers keep one set of listeners
  const handlers = useRef({})
  handlers.current = { onSelectPin, onHoverPin }
  const key = pins.map((pin) => `${pin.id}:${pin.lat},${pin.lng}`).join('|')
  const lit = (id) => id === activeId || id === hoverId

  // the map and its pins: created once the SDK is there, kept in step with the addresses
  useEffect(() => {
    const maps = window.google?.maps
    if (!ready || !maps || !canvas.current) return undefined
    if (!map.current) {
      map.current = new maps.Map(canvas.current, {
        center: { lat: pins[0].lat, lng: pins[0].lng },
        zoom: SINGLE_ZOOM,
        zoomControl: true,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false
      })
    }
    const wanted = new Set(pins.map((pin) => pin.id))
    markers.current.forEach((marker, id) => {
      if (wanted.has(id)) return
      maps.event.clearInstanceListeners(marker)
      marker.setMap(null)
      markers.current.delete(id)
    })
    const bounds = new maps.LatLngBounds()
    pins.forEach((pin) => {
      const position = { lat: pin.lat, lng: pin.lng }
      bounds.extend(position)
      let marker = markers.current.get(pin.id)
      if (!marker) {
        marker = new maps.Marker({ map: map.current, position, title: pin.name, icon: pinIcon(maps, theme, false) })
        marker.addListener('click', () => handlers.current.onSelectPin?.(pin.id))
        marker.addListener('mouseover', () => handlers.current.onHoverPin?.(pin.id))
        marker.addListener('mouseout', () => handlers.current.onHoverPin?.(null))
        markers.current.set(pin.id, marker)
      } else {
        marker.setPosition(position)
        marker.setTitle(pin.name)
      }
    })
    if (pins.length > 1) map.current.fitBounds(bounds)
    else map.current.setCenter({ lat: pins[0].lat, lng: pins[0].lng })
    return undefined
  }, [ready, key])

  // which pin is lit, and the map follows the address the person selected
  useEffect(() => {
    const maps = window.google?.maps
    if (!ready || !maps) return
    markers.current.forEach((marker, id) => {
      marker.setIcon(pinIcon(maps, theme, lit(id)))
      marker.setZIndex(lit(id) ? 2 : 1)
    })
  }, [ready, key, activeId, hoverId, theme])
  useEffect(() => {
    const pin = pins.find((item) => item.id === activeId)
    if (ready && pin && map.current) map.current.panTo({ lat: pin.lat, lng: pin.lng })
  }, [ready, activeId])

  useEffect(() => () => {
    const maps = window.google?.maps
    markers.current.forEach((marker) => {
      maps?.event?.clearInstanceListeners(marker)
      marker.setMap(null)
    })
    markers.current.clear()
    map.current = null
  }, [])

  return <div ref={canvas} className='canvas' role='region' aria-label={label} data-doc-control='address-map' />
}

export default AddressesMap
