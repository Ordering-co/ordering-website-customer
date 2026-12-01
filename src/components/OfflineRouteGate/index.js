import React, { useRef } from 'react'

// the routes while the browser has no network. They used to be unmounted (`{onlineStatus && routes}`), so
// a short cut (the computer going to sleep) threw away the page: on `online` it mounted again and asked for its data
// once, when the network was often not ready yet, and stayed on its error. They now stay mounted and, while there is
// no network, hidden and inert: the offline page (NotNetworkConnectivity) shows in their place, and when the network
// is back the page reappears as it was. The same gate as the Dashboard's .
//  - `hidden` takes the page out of sight and of the accessibility tree; `inert` also keeps it out of the tab order and
//    out of reach of a click. React 18 only renders `inert` as an attribute when it is a string, hence the empty string.
//  - Online it draws no box (`display: contents`), so the page keeps its place in the layout.
//  - An app that starts offline mounts no page until the network comes (as before): a page mounted offline would only
//    ask for its data and fail.
export const OfflineRouteGate = ({ online, children }) => {
  if (!useSeenOnline(online)) return null
  return (
    <div
      data-slot='offline-route-gate'
      hidden={!online}
      inert={online ? undefined : ''}
      style={online ? { display: 'contents' } : undefined}
    >
      {children}
    </div>
  )
}

// Whether the app has had the network since it started (it stays true once it has)
export const useSeenOnline = (online) => {
  const seen = useRef(online)
  if (online) seen.current = true
  return seen.current
}

// The routes keep matching the last location the app had with the network. A page never opened is a chunk to download:
// navigating to it offline (a link, the menu) would make LazyRetry reload the tab, which then fails for good. Offline
// the URL still changes; the new page mounts once the network is back.
export const useRoutesLocation = (location, online) => {
  const last = useRef(location)
  if (online) last.current = location
  return last.current
}
