import React, { useEffect, useRef } from 'react'
import { useTheme } from 'styled-components'
import { FlexTabs, TabsTrack } from './styles'
import { useEvent } from '~components/contexts/EventContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { TabsAction, TabsNavigation, TabsScrollArea } from '~ui/src/design-system/components/Tabs'
import { useEnabledLanguages } from '~ui/src/hooks/useEnabledLanguages'

import { Icon } from '~ui/src/design-system/components/Icon'
import { themeValue } from '~/utils/themeTokens'
import { themeVisible } from '~/utils/themeVisibility'
import { isReferralProgramActive, useReferralProgram } from '~ui/src/components/ReferralDiscovery/useReferralProgram'

/* The account's tabs, over every page of the account : always shown, a row that scrolls sideways on a
   phone and keeps the current tab in view. Each tab is a real link; the app navigates. The views of the profile
   (notifications, language, saved places, students) are tabs of it, with the same conditions as the side menu's
   entries; "My addresses" is a tab of its own only when the list opens on a page of its own. */
export const ProfileOptions = ({ value }) => {
  const [, t] = useLanguage()
  const [events] = useEvent()
  const [{ configs }] = useConfig()
  const { hasMultiple: hasMultipleLanguages } = useEnabledLanguages()
  const theme = useTheme()
  const { conditions } = useReferralProgram()
  const bar = useRef(null)

  const addressesOnPage = themeValue(theme, 'address_list', 'base.layout') === 'new_page'
  const showStudents = configs?.school_module_enabled?.value === '1'

  const handleGoToPage = (data) => {
    events.emit('go_to_page', data)
  }

  // A real link (focusable, its address on hover); the app navigates
  const goTo = (e, page, search) => {
    e.preventDefault()
    handleGoToPage({ page, ...(search ? { search } : {}) })
  }

  const tabs = [
    { id: 'account', page: 'profile', href: '/profile', icon: 'person', label: t('MY_ACCOUNT', 'My Account') },
    themeVisible(theme, 'menu.notifications') && { id: 'notifications', page: 'profile', search: '?view=notifications', href: '/profile?view=notifications', icon: 'bell', label: t('NOTIFICATIONS', 'Notifications') },
    hasMultipleLanguages && themeVisible(theme, 'menu.language') && { id: 'language', page: 'profile', search: '?view=language', href: '/profile?view=language', icon: 'translation', label: t('LANGUAGE', 'Language') },
    !addressesOnPage && themeVisible(theme, 'menu.addresses') && { id: 'savedPlaces', page: 'profile', search: '?view=savedPlaces', href: '/profile?view=savedPlaces', icon: 'environment', label: t('SAVED_PLACES', 'Saved places') },
    showStudents && { id: 'students', page: 'profile', search: '?view=students', href: '/profile?view=students', icon: 'read', label: t('SCHOOL_MY_STUDENTS', 'My students') },
    addressesOnPage && { id: 'addresses', page: 'addresses', href: '/profile/addresses', icon: 'addressBook', label: t('MY_ADDRESSES', 'My addresses') },
    { id: 'orders', page: 'orders', href: '/profile/orders', icon: 'unorderedList', label: t('MY_ORDERS', 'My orders') },
    isReferralProgramActive(conditions) && { id: 'invite', page: 'invite', href: '/profile/invite', icon: 'giftOutline', label: t('INVITE_AND_EARN', 'Invite and earn') }
  ].filter(Boolean)

  // the current tab comes to the middle of a row that scrolls, so a phone never opens on a page whose tab is out of sight
  useEffect(() => {
    const current = bar.current?.querySelector('[aria-current="page"]')
    current?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
  }, [value])

  return (
    <FlexTabs ref={bar} aria-label={t('PROFILE_ACCOUNT_TABS', 'Your account')}>
      {/* the scrollport holds the whole bar: the track (its surface, its tabs) is as wide as its tabs and the port scrolls it,
          so on a phone the tabs never run past the surface they sit on */}
      <TabsScrollArea flex>
        <TabsTrack>
          <TabsNavigation>
            {tabs.map(({ id, page, search, href, icon, label }) => (
              <TabsAction key={id} noWrap active={value === id} href={href} title={label} icon={<Icon name={icon} />} onClick={(e) => goTo(e, page, search)}>
                {label}
              </TabsAction>
            ))}
          </TabsNavigation>
        </TabsTrack>
      </TabsScrollArea>
    </FlexTabs>
  )
}
