import { useEffect, useId, useRef, useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { useSession } from '~components/contexts/SessionContext'
import { useCountdownTimer } from '~ui/hooks/useCountdownTimer'
import { getFormApiFeedback } from '~/utils/formApiFeedback'
import { isOn } from '~/utils/userVerification'
import { RESEND_WAIT_SECONDS } from '~ui/src/components/AuthPage/authAccess'

// How long a customer waits before asking for another code: the login's own wait
export { RESEND_WAIT_SECONDS }
// How long a code is valid
export const CODE_VALID_SECONDS = 600
export const CHANNEL_SMS = 2
export const CHANNEL_WHATSAPP = 4

// the seconds left of a wait that restarts on demand
const useResendWait = () => {
  const [left, setLeft] = useState(0)
  const counting = left > 0
  useEffect(() => {
    if (!counting) return undefined
    const timer = setInterval(() => setLeft((seconds) => Math.max(0, seconds - 1)), 1000)
    return () => clearInterval(timer)
  }, [counting])
  return [left, () => setLeft(RESEND_WAIT_SECONDS), () => setLeft(0)]
}

/**
 * What the verification page does, apart from how it looks: which of the email and the phone the site asks for and
 * which is still pending, the code of the current one, its send, check and resend, and the feedback of each call. Both
 * designs (`classic` and `checklist`) draw the `flow` this returns; the controller (ordering-components) does the API calls.
 */
export const useVerificationFlow = (props) => {
  const {
    verifyEmailState,
    verifyPhoneState,
    sendVerifyEmailCode,
    sendVerifyPhoneCode,
    checkVerifyEmailCode,
    checkVerifyPhoneCode,
    cleanErrorsState,
    useWhatsappVerification
  } = props

  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const [{ auth, user }] = useSession()
  const fieldsId = useId()
  const [otpState, setOtpState] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [verificationState, setVerificationState] = useState({ email: false, phone: false })
  const [phoneState, setPhoneState] = useState(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [selectedChannel, setSelectedChannel] = useState(CHANNEL_SMS)
  const [editingEmail, setEditingEmail] = useState(false)
  const [exiting, setExiting] = useState(false)
  // how many times the customer went back to the start of a step: the focus follows it (parts.js, useFocusFirst)
  const [cancels, setCancels] = useState(0)
  const [resendLeft, startResendWait, clearResendWait] = useResendWait()

  const emailAsked = !!auth && (props.askEmail != null ? !!props.askEmail : isOn(configs, 'verification_email_required'))
  const phoneAsked = !!auth && (props.askPhone != null ? !!props.askPhone : isOn(configs, 'verification_phone_required'))
  const emailPending = emailAsked && !user?.email_verified
  const phonePending = phoneAsked && !user?.phone_verified
  // email first, then the phone: one thing at a time
  const current = emailPending ? 'email' : phonePending ? 'phone' : null
  // "Step 1 of 2": how many things were pending when the page opened
  const pendingAtStart = useRef(null)
  if (pendingAtStart.current === null) pendingAtStart.current = (emailPending ? 1 : 0) + (phonePending ? 1 : 0)
  const total = pendingAtStart.current
  const step = Math.min(total, total - ((emailPending ? 1 : 0) + (phonePending ? 1 : 0)) + 1)

  const [otpLeftTime, , resetOtpLeftTime] = useCountdownTimer(
    CODE_VALID_SECONDS,
    emailPending ? verificationState.email : verificationState.phone
  )

  const codeLength = emailPending ? 6 : 4
  const activeState = emailPending ? verifyEmailState : phonePending ? verifyPhoneState : null
  const codeSent = current ? verificationState[current] : false
  const sending = !!activeState?.loadingSendCode
  const checking = !!activeState?.loadingCheckCode
  const busy = sending || checking || exiting

  const handleSendOtp = (opt, channel) => {
    if (opt !== 'phone' && (!user?.email || editingEmail || verifyEmailState?.loadingSendCode || verifyEmailState?.loadingCheckCode)) return
    setFeedback(null)
    resetOtpLeftTime()
    if (opt === 'phone') {
      const ch = channel || CHANNEL_SMS
      setSelectedChannel(ch)
      sendVerifyPhoneCode({
        cellphone: phoneState?.cellphone,
        country_phone_code: phoneState?.country_phone_code,
        channel: ch
      })
      return
    }
    sendVerifyEmailCode({ email: user?.email })
  }

  // the code of the current thing, to its destination: the stored email, or the phone with the chosen channel
  const send = () => (current === 'phone' ? handleSendOtp('phone', selectedChannel) : handleSendOtp())

  // back to the start of this thing: the digits and the errors go, the wait does not matter any more
  const cancelCode = () => {
    setFeedback(null)
    cleanErrorsState()
    cleanErrorsState('phone')
    setOtpState('')
    clearResendWait()
    setVerificationState({ email: false, phone: false })
    setCancels((count) => count + 1)
  }

  useEffect(() => {
    if (otpState?.length === codeLength) {
      if (verificationState.email) {
        checkVerifyEmailCode({ code: otpState })
        return
      }
      if (verificationState.phone) {
        checkVerifyPhoneCode({
          cellphone: phoneState?.cellphone,
          country_phone_code: +(phoneState?.country_phone_code),
          code: otpState,
          channel: selectedChannel
        })
      }
    }
  }, [otpState])

  useEffect(() => {
    const outcome = activeState?.codeOutcome
    if (!outcome) return
    const checkingOutcome = outcome.action === 'check'
    if (outcome.success) {
      if (!checkingOutcome) {
        // a new code: the old digits go, the customer waits before asking for another
        setOtpState('')
        startResendWait()
        setVerificationState({ email: emailPending, phone: !emailPending })
      }
      return
    }
    const codeVisible = emailPending ? verificationState.email : verificationState.phone
    let fields = []
    if (checkingOutcome && codeVisible) {
      fields = ['code']
    } else if (!checkingOutcome && !codeVisible) {
      if (emailPending && user?.email && !editingEmail) fields = ['email']
      if (!emailPending && phoneState?.formatted) fields = ['cellphone', 'country_phone_code', 'channel']
    }
    // what failed decides what the page offers next: the digits stay, nothing opens a window
    setFeedback({ ...getFormApiFeedback(t, outcome.response, { fields }), action: checkingOutcome ? 'check' : 'send' })
  }, [activeState?.codeOutcome])

  const changeCode = (code) => {
    if (feedback?.fields.code) setFeedback(null)
    setOtpState(code)
  }

  // a new thing to verify starts with no digits
  useEffect(() => {
    if (otpState) setOtpState('')
  }, [verificationState])

  useEffect(() => {
    if (!user || !user?.cellphone || !user?.country_phone_code) return
    setPhoneState({
      cellphone: user?.cellphone,
      country_phone_code: user?.country_phone_code,
      formatted: `+${String(user?.country_phone_code).replace(/^\+/, '')} ${user?.cellphone}`
    })
  }, [user])

  return {
    t,
    fieldsId,
    user,
    guest: !!user?.guest_id,
    emailAsked,
    phoneAsked,
    emailPending,
    phonePending,
    current,
    step,
    total,
    codeLength,
    codeSent,
    otp: otpState,
    changeCode,
    expiresIn: otpLeftTime,
    expired: otpLeftTime === 0,
    resendLeft,
    sending,
    checking,
    busy,
    exiting,
    setExiting,
    useWhatsapp: !!useWhatsappVerification,
    channel: selectedChannel,
    setChannel: setSelectedChannel,
    phone: phoneState,
    feedback,
    clearFeedback: () => setFeedback(null),
    send,
    cancelCode,
    cancels,
    editingEmail,
    editEmail: () => { setFeedback(null); setEditingEmail(true) },
    stopEditingEmail: () => setEditingEmail(false),
    profileOpen,
    openProfile: () => setProfileOpen(true),
    closeProfile: () => setProfileOpen(false),
    verifyEmailState,
    verifyPhoneState
  }
}
