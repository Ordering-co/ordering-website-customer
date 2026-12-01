import React, { useRef } from 'react'
import { useTheme } from 'styled-components'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { InputCodeField } from '~ui/src/design-system/components/InputCodeField'
import { ComponentScope } from '~ui/src/styles/ComponentScope'
import { AUTH_FORM } from '~/utils/authForm'
import { slotButtonOptions } from '~/utils/themeGroups'
import { Container, FieldError } from '../styles'
import { Context, Done, Head, Main, Mark, Marker, Row, RowBody, RowHead, RowOpen, Rows, Shell } from './checklistStyles'
import {
  ChannelChoice,
  EmailEditor,
  ExpiryLine,
  FailureNote,
  PhoneMissing,
  ProfileDialog,
  ResendRow,
  SendButton,
  SessionExit,
  useFocusFirst,
  WarningNoEmail
} from '../parts'

/* "Checklist" (`checklist`): on one side where the customer comes from (the order, or the site), on the other what the site
   asks for as a list, one row per thing with its state. Only the current row is open: its way to send the code, and then ONE
   code field of slots (a paste, the phone's autofill and the keyboard all land in it). Errors are inside the open row. When
   everything is verified, the way back to the order. */

const ContextPanel = ({ context }) => (
  <Context data-doc-control='verification-context'>
    <Mark aria-hidden='true'>
      {context.logo ? <img src={context.logo} data-logo-plate={context.logoPlate || undefined} alt='' /> : context.name?.trim().charAt(0).toUpperCase()}
    </Mark>
    <div>
      <h2>{context.name}</h2>
      <p>{context.note}</p>
    </div>
  </Context>
)

const CodeEntry = ({ flow }) => {
  const codeError = flow.feedback?.fields.code
  const codeErrorId = `${flow.fieldsId}-code-error`
  return (
    <>
      <ExpiryLine flow={flow} />
      <div>
        <InputCodeField
          length={flow.codeLength}
          value={flow.otp}
          onChange={flow.changeCode}
          invalid={!!codeError}
          aria-describedby={codeError ? codeErrorId : undefined}
          autoFocus
        />
        {codeError && <FieldError id={codeErrorId} role='alert'>{codeError}</FieldError>}
      </div>
      <ResendRow flow={flow} />
    </>
  )
}

// what the open row holds: the way to send the code, or the code with its countdowns
const OpenRow = ({ flow, kind }) => {
  const emailError = flow.feedback?.fields.email
  const typing = kind === 'email' && flow.guest && !flow.codeSent && (!flow.user?.email || flow.editingEmail)
  return (
    <RowOpen>
      {typing && <EmailEditor flow={flow} />}
      {!typing && kind === 'email' && !flow.user?.email && <WarningNoEmail />}
      {!typing && emailError && <FieldError id={`${flow.fieldsId}-email-error`} role='alert'>{emailError}</FieldError>}
      {kind === 'phone' && !flow.phone?.formatted && <PhoneMissing flow={flow} />}
      {!typing && !flow.codeSent && (kind === 'email' || flow.phone?.formatted) && (
        <>
          {kind === 'phone' && <ChannelChoice flow={flow} />}
          <SendButton flow={flow} />
        </>
      )}
      {!typing && flow.codeSent && <CodeEntry flow={flow} />}
      <FailureNote flow={flow} />
    </RowOpen>
  )
}

const ChecklistVerification = ({ flow, view }) => {
  const { t } = flow
  const theme = useTheme()
  const kinds = [flow.emailAsked && 'email', flow.phoneAsked && 'phone'].filter(Boolean)
  const verified = (kind) => kind === 'email' ? !!flow.user?.email_verified : !!flow.user?.phone_verified
  const left = kinds.filter((kind) => !verified(kind)).length
  // after Cancel, when the phone follows the email and when everything is verified, the focus goes to the first control of the
  // open row, or to the way back
  const main = useRef(null)
  useFocusFirst(main, `${flow.current}|${view.done}|${flow.cancels}`, flow.busy, view.done
    ? { selector: "[data-doc-control='verification-return']" }
    : { within: "[data-state='active']" })
  const backLabel = view.context.kind === 'order' ? t('VERIFICATION_BACK_TO_ORDER', 'Back to your order') : t('VERIFICATION_CONTINUE', 'Continue')
  return (
    <Container
      data-doc-section='user-verification'
      data-doc-template='checklist'
      data-doc-state={view.done ? 'done' : `${flow.current}-${flow.codeSent ? 'code' : 'pre-send'}`}
    >
      {/* the controls of the form take components.auth_form */}
      <ComponentScope group={AUTH_FORM}>
        <Shell>
          <ContextPanel context={view.context} />
          <Main ref={main} data-doc-control='verification-form'>
            <Head>
              <h1>{t('VERIFICATION_CHECKLIST_TITLE', 'Verify to continue')}</h1>
              <p aria-live='polite'>
                {view.done || !left
                  ? t('VERIFICATION_ALL_DONE', 'Everything is verified.')
                  : left === 1
                    ? t('VERIFICATION_LEFT_ONE', 'One thing left to verify.')
                    : t('VERIFICATION_LEFT_MANY', '_count_ things left to verify.').replace('_count_', left)}
              </p>
            </Head>
            <Rows aria-label={t('VERIFICATION_CHECKLIST_LABEL', 'What the site asks you to verify')}>
              {kinds.map((kind, index) => {
                const state = verified(kind) ? 'complete' : flow.current === kind ? 'active' : 'idle'
                const value = kind === 'phone' ? flow.phone?.formatted : flow.user?.email
                const stateText = state === 'complete'
                  ? t('VERIFICATION_STATE_DONE', 'Verified')
                  : state === 'active'
                    ? flow.codeSent ? t('VERIFICATION_STATE_WAITING_CODE', 'Waiting for the code') : t('VERIFICATION_STATE_TO_VERIFY', 'To verify')
                    : t('VERIFICATION_STATE_NEXT', 'Next')
                return (
                  <Row key={kind} aria-current={state === 'active' ? 'step' : undefined} data-doc-control={`verification-row-${kind}`} data-state={state}>
                    <Marker $state={state} aria-hidden='true'>
                      {state === 'complete' ? <Icon name='check' /> : index + 1}
                    </Marker>
                    <RowBody>
                      <RowHead>
                        <div>
                          <strong>{kind === 'phone' ? t('PHONE', 'Phone') : t('EMAIL', 'Email')}</strong>
                          {value && <span>{value}</span>}
                          <span>{stateText}</span>
                        </div>
                        {state === 'active' && kind === 'email' && flow.guest && !flow.codeSent && !flow.editingEmail && flow.user?.email && (
                          <Button
                            data-doc-control='verification-edit-email'
                            type='button'
                            {...slotButtonOptions(theme, AUTH_FORM, 'cancel', { color: 'secondary' })}
                            shape='text'
                            disabled={flow.busy}
                            onClick={flow.editEmail}
                          >
                            {t('CHANGE', 'Change')}
                          </Button>
                        )}
                      </RowHead>
                      {state === 'active' && <OpenRow flow={flow} kind={kind} />}
                    </RowBody>
                  </Row>
                )
              })}
            </Rows>
            {view.done && (
              <Done>
                <p>{view.context.kind === 'order' ? t('VERIFICATION_DONE_ORDER', 'You are verified. Your order is where you left it.') : t('VERIFICATION_DONE_SITE', 'You are verified.')}</p>
                <Button
                  type='button'
                  data-doc-control='verification-return'
                  {...slotButtonOptions(theme, AUTH_FORM, 'submit', { color: 'primary' })}
                  shape='text'
                  cta
                  onClick={view.onReturn}
                >
                  {backLabel}
                </Button>
              </Done>
            )}
            <SessionExit flow={flow} />
          </Main>
        </Shell>
      </ComponentScope>
      <ProfileDialog flow={flow} />
    </Container>
  )
}

export default ChecklistVerification
