import React, { useEffect, useRef } from 'react'
import ReCAPTCHA from 'react-google-recaptcha'
import { GoogleReCaptchaProvider, useGoogleReCaptcha } from 'react-google-recaptcha-v3'
import { useRecaptcha } from '~ui/hooks/useRecaptcha'

const V3 = ({ executor }) => {
  const { executeRecaptcha } = useGoogleReCaptcha()
  useEffect(() => {
    if (!executeRecaptcha) return undefined
    executor.current = () => executeRecaptcha('site_form')
    return () => { executor.current = null }
  }, [executeRecaptcha, executor])
  return null
}

// The challenge is authoritative for this endpoint. Load the Google libraries
// only for a form that received a public key.
export default function FormRecaptcha ({ config, executor }) {
  const [{ version, siteKey }] = useRecaptcha(true, config)
  const widget = useRef(null)
  useEffect(() => {
    if (version !== 'v2') return undefined
    executor.current = () => {
      const token = widget.current?.getValue()
      if (token) widget.current.reset()
      return token
    }
    return () => { executor.current = null }
  }, [version, executor])

  if (version === 'v2') return <ReCAPTCHA ref={widget} sitekey={siteKey} />
  return (
    <GoogleReCaptchaProvider reCaptchaKey={siteKey}>
      <V3 executor={executor} />
    </GoogleReCaptchaProvider>
  )
}
