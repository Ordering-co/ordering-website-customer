import React, { useEffect, useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { useEvent } from '~components/contexts/EventContext'
import { useSession } from '~components/contexts/SessionContext'
import { UserFormDetailsUI } from '~ui/src/components/UserFormDetails'
import { PROFILE_ROWS, fullName, isRowChanged, savedValue, withoutRow } from '../UserFormDetails/profileChanges'
import { Avatar } from '~ui/src/design-system/components/Avatar'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { ChevronIcon } from '~ui/src/styles/Chevron'
import { useEnabledLanguages } from '~ui/src/hooks/useEnabledLanguages'
import { themeVisible } from '~/utils/themeVisibility'
import { themeValue } from '~/utils/themeTokens'
import { scrollBehavior } from '~/utils/themeMotion'
import { isReferralProgramActive, useReferralProgram } from '~ui/src/components/ReferralDiscovery/useReferralProgram'
import { ProfileLanguage } from './ProfileLanguage'
import { ProfileLogout } from './ProfileLogout'
import { ProfileNotifications } from './ProfileNotifications'
import { fieldLabel, useProfileRequirements } from './useProfileRequirements'
import {
  RecordRoot,
  Identity,
  IdentityPhoto,
  IdentityText,
  IdentityMeta,
  PhotoActions,
  PhotoError,
  MissingStrip,
  SheetBody,
  SheetIndex,
  Sheet,
  Section,
  Block,
  Row,
  RowLink,
  RowText,
  RowName,
  RowValue,
  RowHint,
  RowFlash,
  RowSkeleton,
  RowTitle,
  Unsaved,
  PreferenceList,
  HiddenText,
  HiddenTitle,
  RowAction,
  Fill,
  DoneAction
} from './recordStyles'

// The account sheet (implementation notes, `record`): the whole account on one page. Each detail is a row with its value and the
// action that changes it in place, one row open at a time with its own Save; asking for another row while one holds an
// unsaved change says so. It uses the same form, validation and controller as the classic design (`UserFormDetailsUI` in
// its `row` mode): only what is drawn differs.

// The names the catalog collects are written out as t() calls with their English (a key read from a table is not found)
const SECTIONS = ['personal', 'security', 'preferences', 'places', 'activity', 'session']
const SECTION_ICONS = { personal: 'person', security: 'lock', preferences: 'translation', places: 'environment', activity: 'unorderedList', session: 'logoutOutline' }
const sectionLabels = (t) => ({
  personal: t('PROFILE_SECTION_PERSONAL', 'Personal details'),
  security: t('PROFILE_SECTION_SECURITY', 'Security'),
  preferences: t('PROFILE_SECTION_PREFERENCES', 'Preferences'),
  places: t('PROFILE_SECTION_PLACES', 'Places'),
  activity: t('PROFILE_SECTION_ACTIVITY', 'Activity'),
  session: t('PROFILE_SECTION_SESSION', 'Session')
})
// The profile fields each row asks (the API's names) and the order the rows are in
const rowLabels = (t) => ({
  name: t('PROFILE_FULL_NAME', 'Full name'),
  email: t('EMAIL', 'Email'),
  cellphone: t('PHONE', 'Phone'),
  birthdate: t('BIRTHDATE', 'Birthdate'),
  password: t('PASSWORD', 'Password'),
  language: t('LANGUAGE', 'Language')
})
const addLabels = (t) => ({
  name: t('PROFILE_ADD_NAME', 'Add name'),
  email: t('PROFILE_ADD_EMAIL', 'Add email'),
  cellphone: t('PROFILE_ADD_PHONE', 'Add phone'),
  birthdate: t('PROFILE_ADD_BIRTHDATE', 'Add birthdate')
})
const ROW_OF_FIELD = { name: 'name', lastname: 'name', middle_name: 'name', second_lastname: 'name', email: 'email', cellphone: 'cellphone', birthdate: 'birthdate' }

const phoneText = (user) => {
  const number = savedValue(user, 'cellphone')
  const code = String(user?.country_phone_code ?? '').replace('+', '')
  return number ? (code ? `+${code} ${number}` : number) : ''
}

const dateText = (value, locale) => {
  if (!value) return ''
  const [year, month, day] = String(value).split('-').map(Number)
  try {
    return new Date(year, month - 1, day).toLocaleDateString(locale || undefined, { day: 'numeric', month: 'long', year: 'numeric' })
  } catch (error) {
    return String(value)
  }
}

export const ProfileRecord = ({ props, detailsProps, photo, user }) => {
  const { formState, cleanFormState, handleChangeNotifications, handleButtonUpdateClick, validationFields, showField } = props
  const [languageState, t] = useLanguage()
  const sections = sectionLabels(t)
  const ROW_LABELS = rowLabels(t)
  const ADD_LABELS = addLabels(t)
  const [{ configs }] = useConfig()
  const [events] = useEvent()
  const [{ user: sessionUser }] = useSession()
  const theme = useTheme()
  const { hasMultiple: hasMultipleLanguages, languages: enabledLanguages } = useEnabledLanguages()
  const { required, missing } = useProfileRequirements(user)
  const { conditions: referralConditions } = useReferralProgram()

  const [open, setOpen] = useState(null)
  const [pending, setPending] = useState(null)
  const [flash, setFlash] = useState(null)
  const [formKey, setFormKey] = useState(0)
  const [current, setCurrent] = useState('personal')
  const sheet = useRef(null)
  const savingRow = useRef(null)
  const focusTarget = useRef(null)
  const wasLoading = useRef(false)

  const guest = !!(user?.guest_id || sessionUser?.guest_id)
  const checkout = validationFields?.fields?.checkout
  const rows = {
    name: !showField || showField('name'),
    email: !showField || showField('email'),
    cellphone: !!(checkout?.cellphone?.enabled),
    birthdate: !!(checkout?.birthdate?.enabled),
    password: themeVisible(theme, 'profile.password') && !guest
  }
  const showStudents = configs?.school_module_enabled?.value === '1'
  const addressesOnPage = themeValue(theme, 'address_list', 'base.layout') === 'new_page'
  // the pages of the account the sheet does not hold (the classic design's tabs are not drawn here): always rows here, because the
  // side menu is not always there (menu_toggle off, or a wide screen without the bottom bar) and a page must stay reachable
  const showOrders = themeVisible(theme, 'menu.orders')
  const showInvite = isReferralProgramActive(referralConditions)
  const hasActivity = showOrders || showInvite
  const changes = formState?.changes

  const dirty = (key) => !!key && key !== 'language' && isRowChanged(changes, user, key)
  const isRequired = (key) => (key === 'name' ? ['name', 'lastname'] : [key]).some((field) => required.includes(field))
  const isMissing = (key) => (key === 'name' ? ['name', 'lastname'] : [key]).some((field) => missing.includes(field))

  // ---- opening, closing and saving a row ----
  const focusOn = (selector) => { focusTarget.current = selector }
  const firstFieldOf = (key) => (key === 'language' ? `[data-row="${key}"] [role="group"] button` : `[data-row="${key}"] form input:not([type="hidden"])`)
  const actionOf = (key) => `[data-row="${key}"] [data-row-action]`

  const discard = (key) => {
    if (key && key !== 'language') {
      cleanFormState({ changes: withoutRow(changes, key) })
      setFormKey((value) => value + 1)
    }
  }
  const closeRow = (key) => {
    setOpen(null)
    setPending(null)
    focusOn(actionOf(key))
  }
  const openRow = (key) => {
    setOpen(key)
    setPending(null)
    focusOn(firstFieldOf(key))
  }
  const requestOpen = (key) => {
    if (open === key) { focusOn(firstFieldOf(key)); return }
    if (open && dirty(open)) {
      setPending({ to: key })
      focusOn('[data-unsaved]')
      return
    }
    openRow(key)
  }
  const cancelRow = () => {
    const key = open
    discard(key)
    closeRow(key)
  }
  const requestClose = () => {
    if (!open) return
    if (pending) { setPending(null); focusOn(firstFieldOf(open)); return }
    if (dirty(open)) { setPending({ to: null }); focusOn('[data-unsaved]'); return }
    closeRow(open)
  }
  const saveBeforeLeaving = () => {
    sheet.current?.querySelector(`[data-row="${open}"] form`)?.requestSubmit?.()
  }
  const discardAndLeave = () => {
    const key = open
    const to = pending?.to
    discard(key)
    if (to) openRow(to)
    else closeRow(key)
  }

  // A save that ends well closes its row (and goes where the customer was going); one that fails leaves it open with
  // what the form says about it
  useEffect(() => {
    if (wasLoading.current && !formState?.loading && savingRow.current) {
      const key = savingRow.current
      savingRow.current = null
      if (!formState?.result?.error && Object.keys(formState?.changes || {}).length === 0) {
        setFlash(key)
        if (pending?.to) openRow(pending.to)
        else closeRow(key)
      }
    }
    wasLoading.current = !!formState?.loading
  }, [formState?.loading])

  useEffect(() => {
    if (!flash) return undefined
    const timer = setTimeout(() => setFlash(null), 2000)
    return () => clearTimeout(timer)
  }, [flash])

  useEffect(() => {
    if (!focusTarget.current) return
    const target = sheet.current?.querySelector(focusTarget.current)
    if (!target) return
    focusTarget.current = null
    target.focus?.()
  })

  // the section the customer is reading, for the index
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || !sheet.current) return undefined
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (visible) setCurrent(visible.target.dataset.section)
    }, { rootMargin: '0px 0px -60% 0px' })
    sheet.current.querySelectorAll('[data-section]').forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  const goToSection = (event, id) => {
    event.preventDefault()
    setCurrent(id)
    sheet.current?.querySelector(`[data-section="${id}"]`)?.scrollIntoView?.({ behavior: scrollBehavior(theme), block: 'start' })
  }

  const goTo = (event, page, search) => {
    event.preventDefault()
    events.emit('go_to_page', { page, ...(search ? { search } : {}) })
  }

  // ---- what each row says ----
  const missingText = (label) => (
    <>
      <Icon name='warning' />
      <span>{label}</span>
    </>
  )
  const valueOf = (key) => {
    if (key === 'name') return isMissing('name') ? missingText(t('PROFILE_MISSING_VALUE', 'This detail is missing')) : (fullName({}, user) || t('PROFILE_NOT_ADDED', 'Not added'))
    if (key === 'email') return savedValue(user, 'email') ? <bdi>{savedValue(user, 'email')}</bdi> : t('PROFILE_NOT_ADDED', 'Not added')
    if (key === 'cellphone') return phoneText(user) ? <bdi>{phoneText(user)}</bdi> : (isMissing('cellphone') ? missingText(t('PROFILE_MISSING_VALUE', 'This detail is missing')) : t('PROFILE_NOT_ADDED', 'Not added'))
    if (key === 'birthdate') return savedValue(user, 'birthdate') ? dateText(savedValue(user, 'birthdate'), languageState?.language?.code) : t('PROFILE_NOT_ADDED', 'Not added')
    if (key === 'password') return <span role='img' aria-label={t('PROFILE_PASSWORD_SAVED', 'Saved password')}>••••••••</span>
    // the context keeps only the language's code: its name is in the list of the site's languages
    if (key === 'language') return <bdi>{enabledLanguages?.find((language) => language.code === languageState?.language?.code)?.name || languageState?.language?.name || languageState?.language?.code}</bdi>
    return ''
  }
  const hasValue = (key) => (key === 'name' ? fullName({}, user) !== '' : key === 'cellphone' ? phoneText(user) !== '' : savedValue(user, key) !== '')
  const actionLabel = (key) => {
    if (key === 'language' || key === 'password') return t('PROFILE_CHANGE', 'Change')
    if (isMissing(key) || (!hasValue(key) && ADD_LABELS[key])) return ADD_LABELS[key]
    return t('PROFILE_CHANGE', 'Change')
  }
  const hintOf = (key) => {
    if (key === 'language' || key === 'password') return null
    return isRequired(key)
      ? <RowHint $required>{t('PROFILE_FIELD_REQUIRED', 'Required to order')}</RowHint>
      : <RowHint>{t('PROFILE_FIELD_OPTIONAL', '(optional)')}</RowHint>
  }

  const unsaved = (
    <Unsaved role='alert' tabIndex={-1} data-unsaved>
      <Icon name='warning' />
      <div>
        <b>{t('PROFILE_UNSAVED', 'You have unsaved changes')}</b>
        <div>
          <Button type='button' color='primary' size='sm' onClick={saveBeforeLeaving} loading={!!formState?.loading}>{t('SAVE', 'Save')}</Button>
          <Button type='button' color='secondary' appearance='outline' size='sm' onClick={discardAndLeave} disabled={!!formState?.loading}>{t('PROFILE_DISCARD', 'Discard')}</Button>
        </div>
      </div>
    </Unsaved>
  )

  // Escape closes the row only when it was pressed in the row itself: a calendar or a country list that opens over it
  // (in a portal, which React still bubbles through) closes first, and the key it handled is not the row's
  const escapeOf = (event, close) => {
    if (event.key !== 'Escape' || event.defaultPrevented || !event.currentTarget.contains(event.target)) return
    event.stopPropagation()
    close()
  }

  const closedRow = (key) => (
    <Row key={key} data-row={key}>
      <RowText>
        <RowName>{ROW_LABELS[key]}{hintOf(key)}</RowName>
        <RowValue $missing={isMissing(key)}>{valueOf(key)}</RowValue>
        {flash === key && <RowFlash role='status'><Icon name='check' />{t('PROFILE_SAVED', 'Saved')}</RowFlash>}
      </RowText>
      <RowAction>
        <Button data-row-action type='button' appearance='link' aria-expanded='false' onClick={() => requestOpen(key)}>
          {actionLabel(key)}
          <HiddenText>{' '}{ROW_LABELS[key]}</HiddenText>
        </Button>
      </RowAction>
    </Row>
  )

  const openFormRow = (key) => (
    <Row key={key} $open data-row={key} role='group' aria-labelledby={`${key}-title`} onKeyDown={(event) => escapeOf(event, requestClose)}>
      <RowTitle id={`${key}-title`}>{ROW_LABELS[key]}</RowTitle>
      <UserFormDetailsUI
        key={formKey}
        {...props}
        {...detailsProps}
        view='account'
        profileMode='row'
        profileRequired={required}
        profileFields={PROFILE_ROWS[key]}
        onProfileCancel={cancelRow}
        onSaveStart={() => { savingRow.current = key }}
      />
      {pending && unsaved}
    </Row>
  )

  const row = (key) => (open === key ? openFormRow(key) : closedRow(key))

  // A row whose project field has not arrived: its label and a line where its value and its action will be
  const loadingRow = (key) => (
    <RowSkeleton key={key} aria-hidden='true'>
      <RowText>
        <RowName>{ROW_LABELS[key]}</RowName>
        <RowValue><Skeleton inline width='40%' /></RowValue>
      </RowText>
      <RowAction><Skeleton inline width='4em' /></RowAction>
    </RowSkeleton>
  )

  const languageRow = () => (open === 'language'
    ? (
      <Row key='language' $open data-row='language' role='group' aria-labelledby='language-title' onKeyDown={(event) => escapeOf(event, () => closeRow('language'))}>
        <RowTitle id='language-title'>{ROW_LABELS.language}</RowTitle>
        <PreferenceList><ProfileLanguage /></PreferenceList>
        <DoneAction>
          <Button type='button' color='secondary' appearance='outline' size='md' onClick={() => closeRow('language')}>{t('PROFILE_DONE', 'Done')}</Button>
        </DoneAction>
      </Row>
      )
    : closedRow('language'))

  // ---- the places ----
  const addresses = user?.addresses || []
  const placesValue = addresses.length === 0
    ? t('PROFILE_NO_PLACES', 'None yet')
    : t('PROFILE_PLACES_COUNT', '_count_ saved').replace('_count_', addresses.length)
  const placesPage = addressesOnPage ? ['addresses', '', '/profile/addresses'] : ['profile', '?view=savedPlaces', '/profile?view=savedPlaces']

  // ---- who the customer is ----
  const name = fullName({}, user)
  const email = savedValue(user, 'email')
  const phone = phoneText(user)
  const first = missing.filter((field) => ROW_OF_FIELD[field]).map((field) => ROW_OF_FIELD[field])[0]
  const missingLabels = missing.map((field) => fieldLabel(t, field)).filter(Boolean)

  return (
    <RecordRoot ref={sheet} data-doc-section='user-profile-record'>
      {/* the page's title: the sheet starts with the customer's name, so "My account" is the title for a screen reader */}
      <HiddenTitle>{t('MY_ACCOUNT', 'My Account')}</HiddenTitle>
      <Identity>
        {photo.visible && (
          <IdentityPhoto data-doc-control='profile-photo'>
            <Avatar size='lg' src={photo.src} alt={t('PROFILE_PHOTO', 'Profile photo')} fallback={photo.initials} />
          </IdentityPhoto>
        )}
        <Fill>
          <IdentityText>
            <h2>{name || t('PROFILE_YOUR_NAME', 'Your name')}</h2>
            <p>{t('PROFILE_STORE_SEES_YOU', 'This is how the store sees you when delivering or picking up')}</p>
            <IdentityMeta>
              {email && <span><Icon name='envelope' /><bdi>{email}</bdi></span>}
              {phone && <span><Icon name='phone' /><bdi>{phone}</bdi></span>}
            </IdentityMeta>
          </IdentityText>
          {photo.visible && (
            <>
              <PhotoActions>
                <Button type='button' appearance='link' loading={photo.loading} aria-describedby={photo.error ? photo.errorId : undefined} onClick={photo.pick}>
                  {t('PROFILE_UPLOAD_PHOTO', 'Upload photo')}
                </Button>
                {photo.hasPhoto && (
                  <Button type='button' appearance='link' linkVariant='muted' disabled={photo.loading} onClick={photo.remove}>
                    {t('PROFILE_REMOVE_PHOTO', 'Remove photo')}
                  </Button>
                )}
                <small>{t('PROFILE_PHOTO_HELP', 'JPG or PNG, up to 2 MB')}</small>
              </PhotoActions>
              {photo.error && <PhotoError id={photo.errorId} role='alert'><Icon name='warning' />{photo.error}</PhotoError>}
            </>
          )}
        </Fill>
      </Identity>

      {missing.length > 0 && (
        <MissingStrip role='status' data-doc-control='profile-missing'>
          <div>
            <Icon name='warning' />
            <span>{t('PROFILE_MISSING_TO_ORDER', 'To order, you are missing:')} <b>{missingLabels.join(', ')}</b></span>
          </div>
          {first && rows[first] && (
            <Button type='button' color='secondary' appearance='outline' size='sm' onClick={() => requestOpen(first)}>
              {ADD_LABELS[first]}
            </Button>
          )}
        </MissingStrip>
      )}

      <SheetBody>
        <SheetIndex aria-label={t('PROFILE_SECTIONS', 'Sections of your account')}>
          {SECTIONS.filter((id) => !(id === 'session' && guest) && !(id === 'security' && !rows.password) && !(id === 'activity' && !hasActivity)).map((id) => (
            <a key={id} href={`#${id}`} aria-current={current === id ? 'location' : undefined} onClick={(event) => goToSection(event, id)}>
              <Icon name={SECTION_ICONS[id]} />
              <span>{sections[id]}</span>
            </a>
          ))}
        </SheetIndex>

        <Sheet>
          <Section id='personal' data-section='personal' aria-labelledby='personal-heading'>
            <h2 id='personal-heading'>{sections.personal}</h2>
            <Block>
              {/* what the project asks decides these rows: while its fields load almost every project has the name, the
                  email and the phone, so they are held (a row it does not ask, the birthdate, is not reserved) */}
              {['name', 'email', 'cellphone'].map((key) => (rows[key] ? row(key) : validationFields?.loading && loadingRow(key)))}
              {rows.birthdate && row('birthdate')}
            </Block>
          </Section>

          {rows.password && (
            <Section id='security' data-section='security' aria-labelledby='security-heading'>
              <h2 id='security-heading'>{sections.security}</h2>
              <Block>{row('password')}</Block>
            </Section>
          )}

          <Section id='preferences' data-section='preferences' aria-labelledby='preferences-heading'>
            <h2 id='preferences-heading'>{sections.preferences}</h2>
            <Block>
              {hasMultipleLanguages && themeVisible(theme, 'menu.language') && languageRow()}
              {themeVisible(theme, 'menu.notifications') && (
                <ProfileNotifications
                  rows
                  user={user}
                  formState={formState}
                  handleChangeNotifications={handleChangeNotifications}
                  handleButtonUpdateClick={handleButtonUpdateClick}
                  // a switch saves only its settings: an open row with a change waits for its own Save
                  disabled={dirty(open)}
                />
              )}
            </Block>
          </Section>

          <Section id='places' data-section='places' aria-labelledby='places-heading'>
            <h2 id='places-heading'>{sections.places}</h2>
            <Block>
              {themeVisible(theme, 'menu.addresses') && (
                <RowLink href={placesPage[2]} onClick={(event) => goTo(event, placesPage[0], placesPage[1])}>
                  <RowText>
                    <RowName>{t('SAVED_PLACES', 'Saved places')}</RowName>
                    <RowValue>{placesValue}</RowValue>
                  </RowText>
                  <RowAction><ChevronIcon kind='navigate' size={false} /></RowAction>
                </RowLink>
              )}
              {showStudents && (
                <RowLink href='/profile?view=students' onClick={(event) => goTo(event, 'profile', '?view=students')}>
                  <RowText>
                    <RowName>{t('SCHOOL_MY_STUDENTS', 'My students')}</RowName>
                  </RowText>
                  <RowAction><ChevronIcon kind='navigate' size={false} /></RowAction>
                </RowLink>
              )}
            </Block>
          </Section>

          {hasActivity && (
            <Section id='activity' data-section='activity' aria-labelledby='activity-heading'>
              <h2 id='activity-heading'>{sections.activity}</h2>
              <Block>
                {showOrders && (
                  <RowLink href='/profile/orders' onClick={(event) => goTo(event, 'orders')}>
                    <RowText>
                      <RowName>{t('MY_ORDERS', 'My orders')}</RowName>
                    </RowText>
                    <RowAction><ChevronIcon kind='navigate' size={false} /></RowAction>
                  </RowLink>
                )}
                {showInvite && (
                  <RowLink href='/profile/invite' onClick={(event) => goTo(event, 'invite')}>
                    <RowText>
                      <RowName>{t('INVITE_AND_EARN', 'Invite and earn')}</RowName>
                    </RowText>
                    <RowAction><ChevronIcon kind='navigate' size={false} /></RowAction>
                  </RowLink>
                )}
              </Block>
            </Section>
          )}

          {!guest && (
            <Section id='session' data-section='session' aria-labelledby='session-heading'>
              <h2 id='session-heading'>{sections.session}</h2>
              <ProfileLogout appearance='outline' color='secondary' />
            </Section>
          )}
        </Sheet>
      </SheetBody>
    </RecordRoot>
  )
}
