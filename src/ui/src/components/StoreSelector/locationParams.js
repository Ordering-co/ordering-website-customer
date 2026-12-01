// The fields of a franchise's store that the store selector and `/locations` read (api-core `FranchiseController@businesses`).
// Pure and with no imports: the browser's hook (useFranchiseLocations) and the Worker (worker/locationsSsr.js) ask for the same ones.
export const LOCATION_PARAMS = 'id,name,slug,address,location,schedule,timezone,logo,open,today,phone,online_ordering,city'
