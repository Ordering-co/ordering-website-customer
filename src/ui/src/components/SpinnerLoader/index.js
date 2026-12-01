import React, { useState, useEffect } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { SPINNER_SIZES } from '~ui/src/styles/Spinner'
import { Button } from '~ui/src/design-system/components/Button'
import { useLoadDeadline } from '~ui/src/hooks/useLoadDeadline'
import {
  Container,
  Logo,
  Content,
  Spinner
} from './styles'

export const SpinnerLoader = (props) => {
  const {
    logotype,
    content,
    style,
    iconStyle,
    delayMs,
    deadlineMs,
    deadlineLabel,
    size: sizeProp
  } = props

  // lg is a whole screen (boot, a gate, a page); sm and md are a spinner
  // inside a block, which takes its height from the spinner
  const size = SPINNER_SIZES.includes(sizeProp) ? sizeProp : 'lg'

  // With delayMs the spinner only appears if loading genuinely takes longer
  // than the delay — fast loads render nothing instead of a spinner flash.
  const [visible, setVisible] = useState(!delayMs)
  // outside the language provider (boot) it is the English fallback
  const [, t] = useLanguage()

  useEffect(() => {
    if (!delayMs) return
    const timer = setTimeout(() => setVisible(true), delayMs)
    return () => clearTimeout(timer)
  }, [])

  // implementation notes, opt-in with `deadlineMs`: a gate that waits on something that may never answer ends as an
  // error with Retry (a reload of the page) instead of spinning for good. `deadlineLabel` names it in the telemetry.
  const { timedOut } = useLoadDeadline(Boolean(deadlineMs), { ms: deadlineMs, label: deadlineLabel })

  if (!visible) return null

  if (timedOut) {
    return (
      <Container style={style} $size={size} role='alert'>
        <Content style={{ textTransform: 'none' }}>{t('PAGE_COULD_NOT_LOAD', "We couldn't load this page")}</Content>
        <Button appearance='outline' onClick={() => window.location.reload()}>{t('RETRY', 'Retry')}</Button>
      </Container>
    )
  }

  return (
    <Container style={style} $size={size}>
      {logotype && (
        <Logo>
          <img src={logotype} alt={t('LOGO', 'Logo')} loading='lazy' />
        </Logo>
      )}
      {content && (
        <Content>
          {content}
        </Content>
      )}
      <Spinner className='spinner' style={iconStyle} {...props} size={undefined} $size={size}>
        <div className='spinner-content'>
          <div />
        </div>
      </Spinner>
    </Container>
  )
}
