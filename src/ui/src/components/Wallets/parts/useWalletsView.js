import { useCallback, useEffect, useRef, useState } from 'react'
import { useHistory, useLocation } from 'react-router-dom'

import { GIFT_CARD, selectedWallet, walletParam } from '../walletsData'
import { GIFT_CARDS_ID } from './GiftCards'

// What both designs read of the URL (`?wallet=cash|credit_point|gift_card`) and of the page's events. The URL is the one
// place that says which wallet is shown, so a link, the back button and a reload land where they were.
export const useWalletsView = ({ available, giftCards }) => {
  const history = useHistory()
  const location = useLocation()
  const urlWallet = walletParam(location.search)
  const selected = selectedWallet(urlWallet, available)
  // the gift cards view (or block) the URL asks for, only when the project has them
  const toGiftCards = urlWallet === GIFT_CARD && giftCards

  // the wallet is chosen without adding a step to the history
  const choose = useCallback((type) => {
    const params = new URLSearchParams(location.search)
    params.set('wallet', type)
    history.replace({ pathname: location.pathname, search: `?${params.toString()}`, hash: location.hash })
  }, [history, location.pathname, location.search, location.hash])

  const openGiftCards = () => {
    const params = new URLSearchParams(location.search)
    params.set('wallet', GIFT_CARD)
    history.push({ pathname: location.pathname, search: `?${params.toString()}` })
  }
  const leaveGiftCards = () => {
    const params = new URLSearchParams(location.search)
    params.delete('wallet')
    const search = params.toString()
    history.push({ pathname: location.pathname, search: search ? `?${search}` : '' })
  }

  // a retry starts the movements of a wallet again (a gift card redeemed does not need it: each wallet's controller listens
  // to `gift_card_redeemed` and loads its movements again)
  const [attempts, setAttempts] = useState({})
  const restart = useCallback((type) => setAttempts((current) => ({ ...current, [type]: (current[type] || 0) + 1 })), [])

  return { urlWallet, selected, toGiftCards, choose, openGiftCards, leaveGiftCards, attempts, restart }
}

// `?wallet=gift_card` (or the `#gift-cards` anchor) scrolls to the gift cards once the page has its content
export const useScrollToGiftCards = (enabled, ready) => {
  const location = useLocation()
  const done = useRef(false)
  useEffect(() => {
    if (!enabled || !ready || done.current) return
    if (walletParam(location.search) !== GIFT_CARD && location.hash !== `#${GIFT_CARDS_ID}`) return
    done.current = true
    document.getElementById(GIFT_CARDS_ID)?.scrollIntoView?.({ block: 'start' })
  }, [enabled, ready, location.search, location.hash])
}
