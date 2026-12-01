import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { formatPoints } from '../walletsData'

// The money and the points of the wallet page, as the store writes them: the price formatter of the app (currency,
// separators) and the language's number format, and the words the page uses for them
export const useWalletFormat = () => {
  const [state, t] = useLanguage()
  const [{ parsePrice, parseDate }] = useUtils()
  const language = state?.language?.code

  const money = (value) => parsePrice(value)
  const count = (value) => formatPoints(value, language)
  const pointsUnit = (value) => (Number(value) === 1 ? t('WALLET_POINT_UNIT', 'point') : t('WALLET_POINTS_UNIT', 'points'))
  const pointsText = (value) => (Number(value) === 1
    ? t('WALLET_ONE_POINT', '1 point')
    : t('WALLET_POINTS_COUNT', '_count_ points').replace('_count_', count(value)))
  // the month a movement belongs to (the group's key and its name), in the store's language
  const monthOf = (date) => parseDate(date, { outputFormat: 'YYYY-MM' })
  const monthName = (date) => parseDate(date, { outputFormat: 'MMMM YYYY' })

  return { t, money, count, pointsText, pointsUnit, monthOf, monthName, parseDate }
}
