import React, { useEffect } from 'react'
import { Redirect, useLocation } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'
import { themeStorePath } from '~/utils/singleStore'
import { useFranchiseCart } from '~/contexts/FranchiseCartContext'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { SpinnerLoader } from '~ui/src/components/SpinnerLoader'
import { useLoadDeadline } from '~ui/src/hooks/useLoadDeadline'
import BusinessProductsList from '../BusinessProductsList'
import StoreSelectorPage from '../StoreSelector'
import { useFranchiseMenu } from './franchiseMenu'

const FranchiseMenu = () => {
  const theme = useTheme()
  const [{ site }] = useSite()
  const [, t] = useLanguage()
  const location = useLocation()
  const { menu } = useFranchiseCart()
  const standaloneMenu = useFranchiseMenu(!menu)
  const { mode, store, missingMain, retry } = menu ?? standaloneMenu
  const { timedOut, restart } = useLoadDeadline(mode === 'loading', { label: 'franchise_menu' })

  useEffect(() => {
    if (import.meta.env.DEV && missingMain) console.warn('Franchise menu-first requires an available main store. Showing the store selector.')
  }, [missingMain])

  if (mode === 'error' || timedOut) {
    const retryLocations = () => {
      restart()
      retry()
    }
    return (
      <NotFoundSource
        headingLevel='h1'
        icon='shop'
        content={t('STORE_SELECTOR_ERROR', 'We couldn’t load the locations')}
        subtitle={t('STORE_SELECTOR_ERROR_BODY', 'Check your connection and try again.')}
        btnTitle={t('RETRY', 'Retry')}
        onClickButton={retryLocations}
      />
    )
  }
  if (mode === 'loading') return <SpinnerLoader />
  if (mode === 'store_first') return <StoreSelectorPage />
  if (mode === 'store') {
    const [pathname, query] = themeStorePath(theme, site, store.slug).split('?')
    const params = new URLSearchParams(location.search)
    params.delete('category')
    params.delete('product')
    new URLSearchParams(query).forEach((value, key) => params.set(key, value))
    return <Redirect to={{ pathname, search: params.toString() }} />
  }
  return <BusinessProductsList key={store.id} brandMenuStore={store} />
}

export default FranchiseMenu
