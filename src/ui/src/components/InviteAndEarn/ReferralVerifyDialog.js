import React, { useEffect, useRef } from 'react'
import { UserVerification as UserVerificationController } from '~components/components/UserVerification'
import { InputCode } from '~ui/src/design-system/components/InputCode'
import { ComponentScope } from '~ui/src/styles/ComponentScope'
import { AUTH_FORM } from '~/utils/authForm'
import { useSession } from '~components/contexts/SessionContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import {
  ChannelChoice,
  DestinationRow,
  ExpiryLine,
  FailureNote,
  PhoneMissing,
  ProfileDialog,
  ResendRow,
  SendButton
} from '../UserVerification/parts'
import { FieldError } from '../UserVerification/styles'
import { CodeBlock, Column } from '../UserVerification/layouts/classicStyles'
import { useVerificationFlow } from '../UserVerification/useVerificationFlow'
import { RewardModal } from './RewardModal'
import { rewardVerificationAsk, rewardVerifyLabel } from './rewardAccess'

const ReferralVerifyPanel = (props) => {
  const flow = useVerificationFlow(props)
  const told = useRef(false)
  const verified = !!(flow.user?.email_verified || flow.user?.phone_verified)
  useEffect(() => {
    if (!verified || told.current) return undefined
    told.current = true
    props.onVerified?.()
    return undefined
  }, [verified, props.onVerified])

  const { t } = flow
  const codeErrorId = `${flow.fieldsId}-code-error`
  const codeError = flow.feedback?.fields.code
  const phoneMissing = flow.current === 'phone' && !flow.phone?.formatted

  if (!flow.current) {
    return <p>{t('REFERRAL_VERIFY_TO_USE_HINT', 'Verify your email or your phone to use this reward.')}</p>
  }

  const message = flow.codeSent
    ? t('VERIFICATION_CODE_SENT_MESSAGE', 'Enter the _count_-digit code we sent.').replace('_count_', flow.codeLength)
    : flow.current === 'phone'
      ? t('VERIFICATION_PHONE_CODE_MESSAGE', 'In order to continue using our platform please verify your phone number')
      : t('VERIFICATION_EMAIL_CODE_MESSAGE', 'In order to continue using our platform please verify your email')

  return (
    <ComponentScope group={AUTH_FORM}>
      <Column onSubmit={(event) => event.preventDefault()}>
        <p>{message}</p>
        {phoneMissing
          ? <PhoneMissing flow={flow} />
          : (
            <>
              <DestinationRow flow={flow} />
              {!flow.codeSent && (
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
      </Column>
      <ProfileDialog flow={flow} />
    </ComponentScope>
  )
}

export const ReferralVerifyDialog = ({ onClose, onVerified }) => {
  const [, t] = useLanguage()
  const [{ user }] = useSession()
  const ask = rewardVerificationAsk(user)

  return (
    <RewardModal title={rewardVerifyLabel(ask, t)} onClose={onClose}>
      <UserVerificationController
        includeResponse
        askEmail={ask.askEmail}
        askPhone={ask.askPhone}
        onVerified={onVerified}
        UIComponent={ReferralVerifyPanel}
      />
    </RewardModal>
  )
}
