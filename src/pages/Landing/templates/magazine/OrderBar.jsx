import React from 'react'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { singleStoreSlug } from '~/utils/siteSettings'
import { PhoneOrderBar } from '../shared/PhoneOrderBar'
import { useMainStore } from '../../useFranchiseStores'
import { useText } from './parts'

/** The phone's order bar of the magazine: "Order now" with the store's state (the shared PhoneOrderBar). */
export const MagazineOrderBar = ({ store }) => {
  const t = useText()
  return <PhoneOrderBar store={store} label={t('ORDER_NOW', 'Order now')} />
}

export const OneStoreOrderBar = () => <MagazineOrderBar store={singleStoreSlug(useTheme(), settings)} />

export const FranchiseOrderBar = () => <MagazineOrderBar store={useMainStore().store} />
