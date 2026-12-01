import { useEffect } from 'react'
import { matchPath, useHistory, useLocation } from 'react-router-dom'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { useSiteNavigation } from '~/utils/siteNavigation'
import { ownPathOf } from '../InnerPages/pagesRoutes'
import { pageRedirectPath } from './pageRedirects'
import { CUSTOM_PAGE_PATH } from './useCustomPage'

/**
 * Mounted by App when `/page/<slug>` has no page: if the site's navigation says that slug now redirects to another page, the
 * address is replaced (not pushed) by the destination's: its own route (`/locations`…) or `/page/<to>`. Paints nothing; without redirects
 * (an API that does not send them) it does nothing, and the route is the 404 it was. The Worker answers the same with a 301 (customPageSsr).
 */
export const PageRedirect = () => {
  const { pathname } = useLocation()
  const history = useHistory()
  const theme = useTheme()
  const { navigation } = useSiteNavigation()
  const slug = matchPath(pathname, { path: CUSTOM_PAGE_PATH, exact: true })?.params.slug
  const target = slug ? pageRedirectPath(navigation, slug, (to) => ownPathOf(to, theme, settings)) : null
  useEffect(() => {
    if (target) history.replace(target)
  }, [target])
  return null
}

export default PageRedirect
