import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { isFullWebsite, menuPath, smartBanner } from '~/utils/siteSettings'
import { customNavigation, isLegalLink, useSiteNavigation } from '~/utils/siteNavigation'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { linkProps, NavLink } from '../navigationLink'
import { Column, ColumnTitle, LegalLinks, LocationList } from './styles'

const appStoreUrl = (appleId) => `https://apps.apple.com/app/id${appleId}`
const playStoreUrl = (androidId) => `https://play.google.com/store/apps/details?id=${androidId}`

/** Builder columns and legal links, placed in each footer's own layout. */
export const useFooterNavigation = ({ navigation, socials = [], Group = Column, Title = ColumnTitle, List = LocationList } = {}) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const menu = menuPath(theme, settings)
  const read = useSiteNavigation().navigation
  const custom = customNavigation(navigation === undefined ? read : navigation, { orderingOnly: !isFullWebsite(theme) })
  // The site's navigation: its links in the lists, `system:social` as the column of the networks and `system:app_badges` as
  // the column of the app's stores, each where it stands among the links; the legal pages in a row under the columns.
  const labelOf = (link) => String(link.label || '').trim()
  const { appleId, androidId } = smartBanner(theme, settings)
  const legalLinks = custom ? custom.footer.filter((link) => isLegalLink(link) && linkProps(link, { history, menu }) && labelOf(link)) : []
  const navigationColumns = custom && custom.footer
    .filter((link) => !isLegalLink(link))
    .reduce((groups, link) => {
      const last = groups[groups.length - 1]
      if (link.type === 'system' && (link.target === 'social' || link.target === 'app_badges')) groups.push({ own: link })
      else if (linkProps(link, { history, menu }) && labelOf(link)) {
        if (last && !last.own) last.links.push(link)
        else groups.push({ links: [link] })
      }
      return groups
    }, [])
    .map((group, index) => {
      if (group.links) {
        return (
          <Group key={`links-${index}`}>
            <Title>{t('LANDING_FOOTER_EXPLORE', 'Explore')}</Title>
            <List>
              {group.links.map((link, at) => (
                <li key={`${link.type}:${link.target}:${at}`}><NavLink props={linkProps(link, { history, menu })} appearance='plain'>{labelOf(link)}</NavLink></li>
              ))}
            </List>
          </Group>
        )
      }
      if (group.own.target === 'social') {
        return socials.length > 0 && (
          <Group key={`social-${index}`}>
            <Title>{labelOf(group.own) || t('LANDING_FOLLOW_US', 'Follow')}</Title>
            <List>
              {socials.map(({ key, label, url }) => (
                <li key={key}>
                  <Button appearance='plain' nativeButton={false} render={<a href={url} target='_blank' rel='noopener noreferrer' />}>
                    <Icon name={key} size='md' />
                    {label}
                  </Button>
                </li>
              ))}
            </List>
          </Group>
        )
      }
      return (appleId || androidId) && (
        <Group key={`badges-${index}`}>
          <Title>{labelOf(group.own) || t('LANDING_GET_THE_APP', 'Get the app')}</Title>
          <List>
            {appleId && (
              <li>
                <Button appearance='plain' nativeButton={false} render={<a href={appStoreUrl(appleId)} target='_blank' rel='noopener noreferrer' />} aria-label={t('LANDING_APP_STORE_LABEL', 'Download on the App Store')}>
                  <Icon name='apple' size='md' />
                  App Store
                </Button>
              </li>
            )}
            {androidId && (
              <li>
                <Button appearance='plain' nativeButton={false} render={<a href={playStoreUrl(androidId)} target='_blank' rel='noopener noreferrer' />} aria-label={t('LANDING_PLAY_STORE_LABEL', 'Get it on Google Play')}>
                  <Icon name='google' size='md' />
                  Google Play
                </Button>
              </li>
            )}
          </List>
        </Group>
      )
    })
  const legalRow = legalLinks.length > 0 && (
    <LegalLinks aria-label={t('LANDING_FOOTER_LEGAL', 'Legal')}>
      {legalLinks.map((link, index) => (
        <li key={`${link.target}:${index}`}><NavLink props={linkProps(link, { history, menu })} appearance='plain'>{labelOf(link)}</NavLink></li>
      ))}
    </LegalLinks>
  )

  return { custom: !!custom, navigationColumns, legalRow }
}
