import { useTheme } from 'styled-components'
import { themeVisible } from '~/utils/themeVisibility'

/**
 * What the theme shows of a store in the three designs of the list (`visibility.business_card.*`, the keys the legacy
 * card reads): `logo`, `time` (delivery or pickup time), `fee`, `rating` (`reviews`), `distance`, `closingSoon` (the
 * "N minutes to close" notice) and `favorite` (the heart). The schema's defaults decide the first time; a theme that hides
 * one hides it in every design.
 */
export const useCardVisibility = () => {
  const theme = useTheme()
  return {
    logo: themeVisible(theme, 'business_card.logo'),
    time: themeVisible(theme, 'business_card.time'),
    fee: themeVisible(theme, 'business_card.fee'),
    rating: themeVisible(theme, 'business_card.reviews'),
    distance: themeVisible(theme, 'business_card.distance'),
    closingSoon: themeVisible(theme, 'business_card.closing_soon'),
    favorite: themeVisible(theme, 'business_card.favorite')
  }
}
