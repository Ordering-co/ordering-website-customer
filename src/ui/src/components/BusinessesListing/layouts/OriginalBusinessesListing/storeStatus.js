import { openingLabel } from '~/utils/businessTime'

/**
 * What a closed store says instead of a veil: "Closed (Disabled)" for a store that cannot be entered, else when it opens
 * ("Opens 11:30", with the store's zone when it is not the visitor's: `showTimezone`, as the store page's closed card
 * does) or "Closed" when it has no next opening. Only a closed store asks: an open one has no use for its next opening.
 */
export const closedStatusText = (business, t, { enabled, is12Hours }) => (
  !enabled
    ? `${t('CLOSED', 'Closed')} (${t('DISABLED', 'Disabled')})`
    : openingLabel(business, t, { is12Hours, showTimezone: true }) || t('CLOSED', 'Closed')
)

/**
 * The minutes an open store has left, for its "N minutes to close" notice (the controller counts them down: `minutes` is
 * its `businessWillCloseSoonMinutes`, set only in the last half hour). Not for a store closed or disabled, nor for an order
 * scheduled for a moment (the store is open then, whatever it is now): `null`.
 */
export const closingSoonMinutes = ({ open, moment, minutes }) => (open && !moment && minutes > 0 ? Math.ceil(minutes) : null)

export const closingSoonText = (t, minutes) => `${minutes} ${t('MINUTES_TO_CLOSE', 'minutes to close')}`
