import React from 'react'
import { HelmetTags } from '../../components/HelmetTags'

import { Wallets as WalletsController } from '~ui/src/components/Wallets'

// /wallets: balances, movements and gift cards in one page. The design (classic or single page) is the theme's
// (`components.wallets.base.template`) and `?wallet=cash|credit_point|gift_card` says which part opens.
export const Wallets = (props) => {
  return (
    <>
      <HelmetTags page='wallets' />
      <WalletsController {...props} />
    </>
  )
}

export default Wallets
