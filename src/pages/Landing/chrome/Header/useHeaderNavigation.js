import React, { useRef, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { isFullWebsite, menuPath } from '~/utils/siteSettings'
import { customNavigation, useSiteNavigation } from '~/utils/siteNavigation'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '~ui/src/design-system/components/Sheet'
import { goTo, isPlainClick, scrollToSection } from '../navigate'
import { linkProps, NavLink } from '../navigationLink'
import { PhoneOnly, SheetLinks } from './styles'

/** Builder links and their phone menu, shared by the home headers without coupling their layouts. */
export const useHeaderNavigation = ({ navigation, orderLabel, anchors = [], menuLink = false, appearance = 'ghost', color = 'neutral', orderAction } = {}) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const menu = menuPath(theme, settings)
  const [open, setOpen] = useState(false)
  const opener = useRef(null)
  const pending = useRef(null)
  const read = useSiteNavigation().navigation
  const custom = customNavigation(navigation === undefined ? read : navigation, { orderingOnly: !isFullWebsite(theme) })

  // Scroll or open the address picker only once the sheet has released the page.
  const afterClose = (isOpen) => {
    if (isOpen || !pending.current) return
    const action = pending.current
    pending.current = null
    action()
  }
  const closeThen = (action) => (event) => {
    if (!isPlainClick(event)) return
    event.preventDefault()
    pending.current = action
    setOpen(false)
  }
  const closeThenScroll = (id) => closeThen(() => scrollToSection(id))
  // an anchor with its own `link`: a page of the app (`page`) is pushed once the sheet closes, a section of another page is the
  // browser's own link, and a section of this one (an `#id`, or no `link`) scrolls
  const sheetAnchor = (id, link) => {
    if (link?.page) return closeThen(() => history.push(link.page))
    return link && !link.href.startsWith('#') ? () => setOpen(false) : closeThenScroll(id)
  }

  // the site's own links: those that go somewhere and have a text, the last `order` one apart as the button
  const labelOf = (link) => String(link.label || '').trim() || (link.type === 'order' ? orderLabel || t('ORDER_NOW', 'Order now') : '')
  const reachable = custom ? custom.header.filter((link) => linkProps(link, { history, menu }) && labelOf(link)) : []
  const cta = [...reachable].reverse().find((link) => link.type === 'order')
  const textLinks = reachable.filter((link) => link !== cta)
  const keyOf = (link, index) => `${link.type}:${link.target}:${index}`
  // in the sheet a link closes it (a section scrolls once it has closed)
  const sheetProps = (link) => {
    const props = linkProps(link, { history, menu, onSection: closeThenScroll })
    if (link.type === 'section') return props
    if (!props.onClick) return { ...props, onClick: (event) => { if (isPlainClick(event)) setOpen(false) } }
    return { ...props, onClick: (event) => { props.onClick(event); if (event.defaultPrevented) setOpen(false) } }
  }

  const links = textLinks.map((link, index) => (
    <NavLink key={keyOf(link, index)} props={linkProps(link, { history, menu })} appearance={appearance} color={color}>{labelOf(link)}</NavLink>
  ))
  const orderProps = orderAction && {
    href: orderAction.href,
    onClick: (event) => {
      if (!isPlainClick(event)) return
      event.preventDefault()
      orderAction.onSelect()
    }
  }
  const order = cta && <NavLink props={orderProps || linkProps(cta, { history, menu })}>{labelOf(cta)}</NavLink>
  const trigger = (
    <PhoneOnly>
      <Button ref={opener} appearance='ghost' color={color} shape='icon' aria-label={t('MENU', 'Menu')} aria-haspopup='dialog' aria-expanded={open} onClick={() => setOpen(true)}>
        <Icon name='menu' size='md' />
      </Button>
    </PhoneOnly>
  )
  const sheet = (
    <Sheet open={open} onOpenChange={setOpen} onOpenChangeComplete={afterClose}>
      <SheetContent side='bottom' finalFocus={opener} dir={theme.rtl ? 'rtl' : 'ltr'} aria-describedby={undefined}>
        <SheetHeader><SheetTitle>{t('MENU', 'Menu')}</SheetTitle></SheetHeader>
        <SheetLinks aria-label={t('MENU', 'Menu')}>
          {custom && textLinks.map((link, index) => (
            <NavLink key={keyOf(link, index)} props={sheetProps(link)} appearance='ghost' color='neutral' align='start' fullWidth>{labelOf(link)}</NavLink>
          ))}
          {custom && cta && (
            <NavLink props={orderProps
              ? { href: orderProps.href, onClick: closeThen(orderAction.onSelect) }
              : sheetProps(cta)} fullWidth>{labelOf(cta)}
            </NavLink>
          )}
          {!custom && menuLink && (
            <Button appearance='ghost' color='neutral' align='start' fullWidth nativeButton={false} render={<a href={menu} />} onClick={goTo(history, menu)}>
              {t('MENU', 'Menu')}
            </Button>
          )}
          {!custom && anchors.map(({ id, label, link }) => (
            <Button key={id} appearance='ghost' color='neutral' align='start' fullWidth nativeButton={false} render={<a href={link?.href ?? `#${id}`} aria-current={link?.current} />} onClick={sheetAnchor(id, link)}>
              {label}
            </Button>
          ))}
        </SheetLinks>
      </SheetContent>
    </Sheet>
  )
  return { custom: !!custom, links, order, trigger, sheet }
}
