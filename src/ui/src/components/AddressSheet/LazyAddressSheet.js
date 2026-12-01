import React, { useState } from 'react'
import loadable from '@loadable/component'
import { lazyRetry } from '../../../../components/LazyRetry'

// The sheet (Base UI's drawer and dialog, the address controllers) loads the first time it opens, not with the
// page ; the server render never draws it (it is closed).
const AddressSheet = loadable(() => lazyRetry(() => import('./index')).then((m) => m.default))

/** The AddressSheet, loaded when it first opens and kept mounted so it can leave with its motion. */
export const LazyAddressSheet = (props) => {
  const [opened, setOpened] = useState(false)
  if (props.open && !opened) setOpened(true)
  return opened ? <AddressSheet {...props} /> : null
}
