/** The link to the directions of a store in Google Maps: its point, else its address. */
export const directionsUrl = (business) => {
  const { lat, lng } = business.location || {}
  const hasPoint = lat != null && lng != null && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))
  const destination = hasPoint ? `${lat},${lng}` : encodeURIComponent(business.address)
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}`
}
