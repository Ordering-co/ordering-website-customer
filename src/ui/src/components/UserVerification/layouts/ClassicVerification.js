import React, { useRef } from 'react'
import { InputCode } from '~ui/src/design-system/components/InputCode'
import { ComponentScope } from '~ui/src/styles/ComponentScope'
import { AUTH_FORM } from '~/utils/authForm'
import { Container, FieldError, WrapperText } from '../styles'
import { Column, CodeBlock, StepLine } from './classicStyles'
import {
  ChannelChoice,
  DestinationRow,
  ExpiryLine,
  FailureNote,
  PhoneMissing,
  ProfileDialog,
  ResendRow,
  SendButton,
  SessionExit,
  useFocusFirst
} from '../parts'

/* "Code boxes" (`classic`): the page of today, refined. A title that says what is being verified, the destination in full
   (Change for a guest), the code's boxes with when it expires and when it can be sent again, every error in the page with what
   to do, "Step 1 of 2" when the site asks for the email and the phone, and the way out on the page. */

const titleOf = (flow, t) => {
  if (flow.current === 'phone') return flow.codeSent ? t('VERIFICATION_TITLE_PHONE_SENT', 'Check your phone') : t('VERIFICATION_TITLE_PHONE', 'Verify your phone')
  return flow.codeSent ? t('VERIFICATION_TITLE_EMAIL_SENT', 'Check your email') : t('VERIFICATION_TITLE_EMAIL', 'Verify your email')
}

const messageOf = (flow, t) => {
  if (flow.codeSent) return t('VERIFICATION_CODE_SENT_MESSAGE', 'Enter the _count_-digit code we sent.').replace('_count_', flow.codeLength)
  return flow.current === 'phone'
    ? t('VERIFICATION_PHONE_CODE_MESSAGE', 'In order to continue using our platform please verify your phone number')
    : t('VERIFICATION_EMAIL_CODE_MESSAGE', 'In order to continue using our platform please verify your email')
}

const ClassicVerification = ({ flow }) => {
  const { t } = flow
  const codeErrorId = `${flow.fieldsId}-code-error`
  const codeError = flow.feedback?.fields.code
  const phoneMissing = flow.current === 'phone' && !flow.phone?.formatted
  // after Cancel and when the phone follows the email, the focus goes to the first control of the step
  const form = useRef(null)
  useFocusFirst(form, `${flow.current}|${flow.cancels}`, flow.busy)
  return (
    <Container
      data-doc-section='user-verification'
      data-doc-template='classic'
      data-doc-state={`${flow.current}-${flow.codeSent ? 'code' : 'pre-send'}`}
    >
      {/* the controls of the form take components.auth_form */}
      <ComponentScope group={AUTH_FORM}>
        <Column ref={form} data-doc-control='verification-form' onSubmit={(event) => event.preventDefault()}>
          {flow.total > 1 && (
            <StepLine aria-live='polite'>{t('VERIFICATION_STEP', 'Step _step_ of _total_').replace('_step_', flow.step).replace('_total_', flow.total)}</StepLine>
          )}
          <WrapperText>
            <h1>{titleOf(flow, t)}</h1>
            <p>{messageOf(flow, t)}</p>
          </WrapperText>

          {phoneMissing
            ? <PhoneMissing flow={flow} />
            : (
              <>
                <DestinationRow flow={flow} />
                {!flow.codeSent && !(flow.current === 'email' && flow.guest && (!flow.user?.email || flow.editingEmail)) && (
                  <>
                    <ChannelChoice flow={flow} />
                    <SendButton flow={flow} />
                  </>
                )}
                {flow.codeSent && (
                  <CodeBlock>
                    <ExpiryLine flow={flow} />
                    <div>
                      <InputCode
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
                  </CodeBlock>
                )}
              </>
              )}

          <FailureNote flow={flow} />
          <SessionExit flow={flow} lead={t('VERIFICATION_NOT_YOUR_ACCOUNT', 'Not your account?')} />
        </Column>
      </ComponentScope>
      <ProfileDialog flow={flow} />
    </Container>
  )
}

export default ClassicVerification
