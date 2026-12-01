import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { themeModeLogo } from '~/utils/siteBranding'
import { ownSiteName } from '~/utils/resolvePwaBranding'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { ComponentScope } from '~ui/src/styles/ComponentScope'
import { AUTH_FORM } from '~/utils/authForm'
import { slotButtonOptions } from '~/utils/themeGroups'
import { LogoName } from '../styles'
import {
  AccessForm,
  AccessPage,
  AccessPanel,
  AccessTitle,
  LinkStatus,
  Outcome,
  OutcomeIcon,
  RequestNote,
  SrOnly
} from '../partsStyles'
import { ManualCodes } from '../ManualCodes'
import { NewPasswordFields, useNewPasswordForm } from '../newPassword'
import { RequestNewLink } from '../RequestNewLink'
import { LINK_CHECKING, LINK_EXPIRED, LINK_INVALID, LINK_VALID, signInHref, useResetLinkCheck } from '../resetLink'

/* "We check the link first" (`link_check`, implementation notes): the page of access for a new password. It asks the API about the
   link as soon as the page opens: a link that expired says so before anything is typed and lets the customer ask for
   another one right there; a good one shows the form with its rule and its strength in view; until the API answers (a few seconds at most) the page
   says it is checking and shows no form. Where the API has no check (or
   it fails) the page is the form and the API says at submit if the link was bad, as the classic page does. It draws no
   hero and none of pages.reset_password's sections: they stay in the theme and come back with `classic`. */

const LinkCheckReset = (props) => {
  const { code, random } = props
  const form = useNewPasswordForm(props)
  const check = useResetLinkCheck({ code, random })
  const location = useLocation()
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ site }] = useSite()

  const { src: logo, plate: logoPlated } = themeModeLogo(theme, 'logotype')
  const ownName = !logo && ownSiteName({ theme, site })
  const submitOptions = (color) => slotButtonOptions(theme, AUTH_FORM, 'submit', { color, size: 'lg' })

  const linkFailed = form.badLink || check.status === LINK_EXPIRED || check.status === LINK_INVALID
  const view = form.saved
    ? 'done'
    : linkFailed
      ? 'link-failed'
      : !form.hasLink
          ? 'manual-codes'
          : check.status === LINK_CHECKING ? 'checking' : 'new-password'

  // What each view says in its title and in its first line
  const failedTitle = !form.badLink && check.status === LINK_EXPIRED
    ? t('RESET_LINK_EXPIRED', 'This link has expired')
    : t('RESET_LINK_NOT_WORKING', 'This link no longer works')
  const failedText = form.badLink
    ? t('FORM_RESET_LINK_INVALID', 'This password reset link is invalid or expired. Request a new one.')
    : check.status === LINK_EXPIRED
      ? t('RESET_LINK_EXPIRED_TEXT', 'Reset links stop working after a while. Enter your email and we will send you a new one.')
      : t('RESET_LINK_INVALID_TEXT', 'This link is incomplete or no longer valid. Enter your email and we will send you a new one.')
  // the sentence has its email where each language puts it
  const verifiedFor = t('RESET_LINK_VALID_FOR', 'Link verified for _email_').split('_email_')
  const titles = {
    done: t('PASSWORD_SAVED', 'Password saved'),
    'link-failed': failedTitle,
    checking: t('RESET_PANEL_TITLE', 'Choose a new password'),
    'new-password': t('RESET_PANEL_TITLE', 'Choose a new password'),
    'manual-codes': t('RESET_PANEL_NO_LINK_TITLE', 'Open the link from your email')
  }

  return (
    <AccessPage data-doc-section='password-reset' data-doc-state={view} data-link-check={check.status}>
      <AccessPanel>
        <ComponentScope group={AUTH_FORM}>
          {logo
            ? <img src={logo} alt={t('LOGO', 'Logo')} height='60' data-logo-plate={logoPlated || undefined} loading='lazy' />
            : ownName && <LogoName title={ownName}>{ownName}</LogoName>}
          <AccessTitle>{titles[view]}</AccessTitle>

          {view === 'done' && (
            <>
              <Outcome role='status'>
                <OutcomeIcon data-tone='success'><Icon name='check' aria-hidden='true' /></OutcomeIcon>
                <p>{t('RESET_SAVED_TEXT', 'Your password was changed. Sign in with it to continue.')}</p>
              </Outcome>
              <Button
                data-doc-control='password-reset-sign-in'
                {...submitOptions('primary')}
                shape='text'
                fullWidth
                role='link'
                nativeButton={false}
                render={<Link to={signInHref({ email: check.email, from: location.state?.from })} />}
              >
                {t('SIGN_IN', 'Sign in')}
              </Button>
            </>
          )}

          {view === 'link-failed' && (
            <>
              <Outcome role='alert'>
                <OutcomeIcon data-tone='warning'><Icon name='warning' aria-hidden='true' /></OutcomeIcon>
                <p>{failedText}</p>
              </Outcome>
              <RequestNewLink />
            </>
          )}

          {view === 'manual-codes' && (
            <>
              <Outcome>
                <p>{t('RESET_PASSWORD_NO_LINK', 'Open the link from your email to choose a new password. If you do not have it, request a new one.')}</p>
              </Outcome>
              <RequestNewLink />
              <ManualCodes
                form={form}
                code={code}
                random={random}
                renderSubmit={() => <Button type='submit' {...submitOptions('primary')} shape='text'>{t('SUBMIT_CODES', 'Submit codes')}</Button>}
              />
            </>
          )}

          {view === 'checking' && (
            <LinkStatus role='status'>
              <Icon name='loaderCircle' aria-hidden='true' />
              <span>{t('RESET_LINK_CHECKING', 'Checking your link…')}</span>
            </LinkStatus>
          )}

          {view === 'new-password' && (
            <>
              {check.status === LINK_VALID && (
                <LinkStatus role='status' data-status='valid'>
                  <Icon name='check' aria-hidden='true' />
                  <span>
                    {check.email
                      ? verifiedFor.map((part, index) => <React.Fragment key={index}>{index > 0 && <bdi dir='ltr'>{check.email}</bdi>}{part}</React.Fragment>)
                      : t('RESET_LINK_VALID', 'Link verified')}
                  </span>
                </LinkStatus>
              )}
              <AccessForm noValidate onSubmit={form.submit}>
                {/* the account the password is for, so the password manager saves it under its email */}
                {check.email && (
                  <SrOnly aria-hidden='true'>
                    <Input type='email' name='username' autoComplete='username' value={check.email} readOnly tabIndex={-1} />
                  </SrOnly>
                )}
                <NewPasswordFields form={form} meter />
                {form.feedback.message && <RequestNote role='alert' data-tone='error'>{form.feedback.message}</RequestNote>}
                <Button
                  data-doc-control='password-reset-submit'
                  type='submit'
                  {...submitOptions(form.loading ? 'secondary' : 'primary')}
                  shape='text'
                  loading={form.loading}
                  disabled={form.loading}
                >
                  {t('RESET_SAVE_PASSWORD', 'Save password')}
                </Button>
              </AccessForm>
            </>
          )}
        </ComponentScope>
      </AccessPanel>
    </AccessPage>
  )
}

export default LinkCheckReset
