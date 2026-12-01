import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import loadable from '@loadable/component'
import { themeModeLogo } from '~/utils/siteBranding'
import { ownSiteName } from '~/utils/resolvePwaBranding'

import {
  ResetPasswordContainer,
  FormSide,
  FormBody,
  HeroSide,
  FormInput,
  TitleHeroSide,
  HiddenTitle,
  LogoName
} from './styles'
import { Outcome, OutcomeIcon } from './partsStyles'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'
import { ResetPassword as ResetPasswordController } from '~components/components/ResetPassword'
import { Alert } from '~ui/src/components/Confirm'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { LoginForm } from '~ui/src/components/LoginForm'
import { AUTH_WINDOW_WIDTH } from '~ui/src/components/LoginForm/authWindow'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { ComponentScope } from '~ui/src/styles/ComponentScope'
import { AUTH_FORM } from '~/utils/authForm'
import { slotButtonOptions } from '~/utils/themeGroups'
import { usePageSections } from '~ui/hooks/usePageSections'
import { lazyRetry } from '~/components/LazyRetry'
import { NewPasswordFields, useNewPasswordForm } from './newPassword'
import { ManualCodes } from './ManualCodes'
import { RequestNewLink } from './RequestNewLink'
import { RESET_PASSWORD_TEMPLATE_LINK_CHECK, resetPasswordTemplate } from './resetPasswordTemplate'

// The link check design (the default) loads when the theme asks for it; the classic page, with its hero and sections,
// never brings it. While it loads, nothing: the page is an empty box for the instant the chunk takes.
const LinkCheckReset = loadable(() => lazyRetry(() => import('./layouts/LinkCheckReset')))

const ClassicResetUI = (props) => {
  const { code, random } = props

  const form = useNewPasswordForm(props)
  const [openAuthModal, setOpenAuthModal] = useState(false)
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ site }] = useSite()
  // The sections of the page (pages.reset_password): the hero and the form,
  // in the theme's order (side by side from 992px, one over the other below)
  const { render, isVisible } = usePageSections('reset_password')
  const { hasLink, saved, badLink } = form

  const { src: logo, plate: logoPlated } = themeModeLogo(theme, 'logotype')
  // the logo box is 60 tall and as wide as the image (no width)
  const logoSize = { height: '60', 'data-logo-plate': logoPlated || undefined }
  const ownName = !logo && ownSiteName({ theme, site })
  const mark = logo
    ? <img src={logo} alt={t('LOGO', 'Logo')} {...logoSize} loading='lazy' />
    : ownName && <LogoName title={ownName}>{ownName}</LogoName>

  const submitOptions = (color) => slotButtonOptions(theme, AUTH_FORM, 'submit', { color, size: 'lg' })
  const state = saved ? 'done' : badLink ? 'link-expired' : hasLink ? 'new-password' : 'manual-codes'

  // The link no longer works (the API said so when the password was sent): the way to another one, in the form's place
  const expired = (
    <FormBody>
      <Outcome role='alert'>
        <OutcomeIcon data-tone='warning'><Icon name='warning' aria-hidden='true' /></OutcomeIcon>
        <h2>{t('RESET_LINK_NOT_WORKING', 'This link no longer works')}</h2>
        <p>{t('FORM_RESET_LINK_INVALID', 'This password reset link is invalid or expired. Request a new one.')}</p>
      </Outcome>
      <RequestNewLink />
    </FormBody>
  )

  // The password is saved: it says so in the form's place, and signing in is one button away (the dialog opens on it, not before)
  const done = (
    <FormBody>
      <Outcome role='status'>
        <OutcomeIcon data-tone='success'><Icon name='check' aria-hidden='true' /></OutcomeIcon>
        <h2>{t('PASSWORD_RESET_SUCCESS', 'Password changed successfully')}</h2>
        <p>{t('RESET_SIGN_IN_WITH_NEW', 'Sign in with your new password.')}</p>
      </Outcome>
      <Button
        data-doc-control='password-reset-sign-in'
        type='button'
        {...submitOptions('primary')}
        shape='text'
        onClick={() => setOpenAuthModal(true)}
      >
        {t('SIGN_IN', 'Sign in')}
      </Button>
    </FormBody>
  )

  const passwordForm = (
    <FormInput noValidate onSubmit={form.submit}>
      <NewPasswordFields form={form} />
      <Button
        data-doc-control='password-reset-submit'
        type='submit'
        {...submitOptions(form.loading ? 'secondary' : 'primary')}
        shape='text'
        loading={form.loading}
        disabled={form.loading}
      >
        {t('CHANGE_PASSWORD', 'Change password')}
      </Button>
    </FormInput>
  )

  // No link in the address: the way to ask for one, and the codes of the email, folded, for who has them
  const withoutLink = (
    <FormBody>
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
    </FormBody>
  )

  return (
    <ResetPasswordContainer
      data-doc-section='password-reset'
      data-doc-state={state}
    >
      {/* the page's h1 is the hero's title: with the hero hidden by the theme
          it stays, only for assistive technology */}
      {!isVisible('hero') && <HiddenTitle>{t('TITLE_RESET_PASSWORD', 'Reset password')}</HiddenTitle>}
      {render({
        hero: () => (
          <HeroSide>
            <TitleHeroSide>
              <h1>{t('TITLE_RESET_PASSWORD', 'Reset password')}</h1>
              <p>{t('RESET_PASSWORD_HERO_TEXT', 'Choose a new password for your account')}</p>
            </TitleHeroSide>
          </HeroSide>
        ),
        form: () => (
          <FormSide>
            <ComponentScope group={AUTH_FORM}>
              {mark}
              {saved ? done : badLink ? expired : hasLink ? passwordForm : withoutLink}
            </ComponentScope>
          </FormSide>
        )
      }, { group: 'main' })}
      {openAuthModal && (
        <DialogOverlay
          open={openAuthModal}
          onClose={() => setOpenAuthModal(false)}
          width={AUTH_WINDOW_WIDTH}
        >
          <LoginForm
            handleSuccessLogin={(user) => user && setOpenAuthModal(false)}
            useLoginByCellphone
            isPopup
          />
        </DialogOverlay>
      )}
      <Alert
        title={t('RESET_PASSWORD', 'Reset Password')}
        content={form.feedback.message}
        acceptText={t('CLOSE', 'Close')}
        open={!!form.feedback.message}
        onClose={form.clearMessage}
        onAccept={form.clearMessage}
        closeOnBackdrop={false}
      />
    </ResetPasswordContainer>
  )
}

export const ResetPassword = (props) => {
  const theme = useTheme()
  const resetPasswordProps = {
    ...props,
    UIComponent: resetPasswordTemplate(theme) === RESET_PASSWORD_TEMPLATE_LINK_CHECK ? LinkCheckReset : ClassicResetUI
  }

  return <ResetPasswordController {...resetPasswordProps} />
}
