import React, { useEffect, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { menuPath, siteName } from '~/utils/siteSettings'
import { usePageSections } from '~ui/hooks/usePageSections'
import { Button } from '~ui/src/design-system/components/Button'
import { galleryPhotos, useStoreLanding } from '../../useStoreLanding'
import { useHeaderNavigation } from '../../chrome/Header/useHeaderNavigation'
import { goTo, jumpTo } from '../../chrome/navigate'
import { LANDING_HERO_ID } from '../shared/PhoneOrderBar'
import { splitNative } from './facts'
import { StatusLine, useText } from './parts'
import { useStoreStatus } from './useMagazine'
import { AnchorRoom, Bar, BarEnd, BarInner, Brand, Nav } from './styles'

export const PLATE_ATTRIBUTE = 'data-magazine-plate'

/**
 * Whether the name at the top of the page is still on screen: the header's own name stays out of sight until it has
 * scrolled away. Without an IntersectionObserver (or a plate) the header's name is always there.
 */
const usePlateInView = (track) => {
  const [inView, setInView] = useState(true)
  useEffect(() => {
    const plate = document.querySelector(`[${PLATE_ATTRIBUTE}]`)
    if (!plate || typeof IntersectionObserver === 'undefined') {
      setInView(false)
      return undefined
    }
    const observer = new IntersectionObserver((entries) => setInView(entries[entries.length - 1].isIntersecting))
    observer.observe(plate)
    return () => observer.disconnect()
  }, [track])
  return inView
}

/**
 * The header of the magazine: the store's name (once the big one has scrolled away), the links to the sections the page
 * has (the menu, the photos, where to find it), its state and "Order now". On a phone the links are the menu and where
 * to find it; the order bar has the rest.
 * @param {object} props
 * @param {number|string} props.store the store's id or slug
 * @param {string} [props.brandName] the name shown instead of the store's (the franchise's)
 * @param {boolean} [props.locations] the page lists the franchise's stores (its "find us")
 */
export const MagazineHeader = ({ store, brandName, locations = false }) => {
  const t = useText()
  const theme = useTheme()
  const history = useHistory()
  const { isVisible } = usePageSections('landing')
  const { business, menu } = useStoreLanding(store, ['menu'])
  const inView = usePlateInView(business.loading)
  const status = useStoreStatus(business.data)
  const menuHref = menuPath(theme, settings)
  const builder = useHeaderNavigation()

  const name = splitNative(brandName || business.data?.name || siteName(theme)).latin
  const hasMenu = isVisible('menu') && (menu.loading || menu.data?.length > 0)
  const hasGallery = isVisible('gallery') && galleryPhotos(business.data).length > 0
  const findTarget = locations ? (isVisible('locations') ? 'landing-locations' : null) : (isVisible('visit') && String(business.data?.address || '').trim() ? 'landing-visit' : null)
  const link = (id, label, wide) => (
    <Button key={id} appearance='ghost' color='neutral' data-wide={wide || undefined} nativeButton={false} render={<a href={`#${id}`} />} onClick={jumpTo(id)}>{label}</Button>
  )

  return (
    <Bar data-landing-chrome='header'>
      <AnchorRoom />
      <BarInner>
        <Brand href={`#${LANDING_HERO_ID}`} data-hidden={inView} onClick={jumpTo(LANDING_HERO_ID)} tabIndex={inView ? -1 : undefined}>{name}</Brand>
        <Nav aria-label={t('LANDING_MAIN_NAV', 'Main')} $builder={builder.custom}>
          {builder.custom
            ? builder.links
            : (
              <>
                {hasMenu
                  ? link('landing-menu', t('MENU', 'Menu'))
                  : <Button appearance='ghost' color='neutral' nativeButton={false} render={<a href={menuHref} />} onClick={goTo(history, menuHref)}>{t('MENU', 'Menu')}</Button>}
                {hasGallery && link('landing-gallery', t('LANDING_GALLERY', 'Gallery'), true)}
                {findTarget && link(findTarget, locations ? t('LANDING_OUR_LOCATIONS', 'Our locations') : t('LANDING_FIND_US', 'Find us'))}
              </>
              )}
        </Nav>
        <BarEnd>
          <StatusLine status={status} small />
          {builder.custom
            ? builder.order
            : <Button nativeButton={false} render={<a href={menuHref} />} onClick={goTo(history, menuHref)}>{t('ORDER_NOW', 'Order now')}</Button>}
        </BarEnd>
        {builder.custom && builder.trigger}
      </BarInner>
      {builder.custom && builder.sheet}
    </Bar>
  )
}

export default MagazineHeader
