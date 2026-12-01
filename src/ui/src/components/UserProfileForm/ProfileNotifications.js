import React, { useId, useState } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Choice } from '~ui/src/design-system/components/Choice'
import { Switch } from '~ui/src/design-system/components/Switch'
import { themeVisible } from '~/utils/themeVisibility'
import { NotificationChoiceList } from '../UserFormDetails/styles'
import { Row, RowAction, RowText, SwitchGroup, SwitchLabel } from './recordStyles'

// The marketing notifications as rows with a switch (record: in the account sheet itself). Each switch saves when it is
// changed, with the controller's own `handleChangeNotifications`, as the notifications view of the form does; the theme
// can hide the SMS and push channels (profile.notifications.sms, profile.notifications.push).
// `rows` (the account sheet): each channel is a row of the sheet, its name at the start and the switch in the action
// column at the end, separated from the next by the sheet's line; the state is the switch's alone. Without it, the rows
// are choices (the notifications view).
export const ProfileNotifications = ({ user, formState, handleChangeNotifications, handleButtonUpdateClick, disabled, onBeforeChange, rows = false }) => {
  const id = useId()
  const [, t] = useLanguage()
  const theme = useTheme()
  const settings = formState?.result?.result?.settings ?? formState?.changes?.settings ?? user?.settings
  const [list, setList] = useState({
    email: !!settings?.email?.newsletter,
    sms: !!settings?.sms?.newsletter,
    notification: !!settings?.notification?.newsletter
  })

  const options = [
    { key: 'email', label: t('EMAILS', 'Emails') },
    ...(themeVisible(theme, 'profile.notifications.sms') ? [{ key: 'sms', label: t('SMS', 'Sms') }] : []),
    ...(themeVisible(theme, 'profile.notifications.push') ? [{ key: 'notification', label: t('PUSH_NOTIFICATIONS', 'Push Notifications') }] : [])
  ]

  const change = (key, checked) => {
    const next = { ...list, [key]: checked }
    setList(next)
    // the switch saves the settings and nothing else: the account's edits wait for their row
    onBeforeChange?.()
    handleChangeNotifications(next, (changes) => handleButtonUpdateClick(changes, false, undefined, { dontToggleEditMode: true }))
  }

  if (rows) {
    return (
      <SwitchGroup role='group' aria-label={t('MARKETING_NOTIFICATIONS', 'Marketing Notifications')}>
        {options.map(({ key, label }) => (
          <Row key={key} data-row={`notifications-${key}`}>
            <RowText><SwitchLabel htmlFor={`${id}-${key}`}>{label}</SwitchLabel></RowText>
            <RowAction>
              <Switch
                id={`${id}-${key}`}
                checked={!!list[key]}
                onCheckedChange={(checked) => change(key, checked)}
                disabled={disabled || !!formState?.loading}
              />
            </RowAction>
          </Row>
        ))}
      </SwitchGroup>
    )
  }

  return (
    <NotificationChoiceList role='group' aria-label={t('MARKETING_NOTIFICATIONS', 'Marketing Notifications')}>
      {options.map(({ key, label }) => (
        <Choice
          key={key}
          type='switch'
          title={label}
          checked={!!list[key]}
          onCheckedChange={(checked) => change(key, checked)}
          disabled={disabled || !!formState?.loading}
        />
      ))}
    </NotificationChoiceList>
  )
}
