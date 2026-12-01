import React, { useEffect } from 'react'
import { ReferralGlyph19 } from '~ui/src/components/Icon/referralGlyphs'
import { createPortal } from 'react-dom'
import { ModalBackdrop, ModalBody, ModalClose, ModalFoot, ModalHead, ModalHeading, ModalSheet, ModalTitle } from './styles'

export const RewardModal = ({ title, icon, onClose, children, footer, wide }) => {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <ModalBackdrop onClick={onClose}>
      <ModalSheet $wide={wide}
        role='dialog'
        aria-modal='true'
        aria-labelledby='reward-dialog-title'
        onClick={(event) => event.stopPropagation()}
      >
        <ModalHead>
          <ModalHeading>
            {icon}
            <ModalTitle id='reward-dialog-title'>{title}</ModalTitle>
          </ModalHeading>
          <ModalClose type='button' aria-label='Close' onClick={onClose}>
            <ReferralGlyph19 />
          </ModalClose>
        </ModalHead>
        <ModalBody>{children}</ModalBody>
        {footer && <ModalFoot>{footer}</ModalFoot>}
      </ModalSheet>
    </ModalBackdrop>,
    document.body
  )
}
