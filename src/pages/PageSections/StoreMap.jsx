import React from 'react'
import { LocationsMap } from '~ui/src/components/StoreSelector/parts'

/** The still map of `store_finder` (its own chunk: no section draws one unless it asks for it). */
const StoreMap = ({ stores }) => <LocationsMap stores={stores} />

export default StoreMap
