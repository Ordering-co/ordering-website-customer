import React from 'react'
import { Dot } from '~ui/src/design-system/components/Dot'
import { statusParts } from './text'
import { Status } from './styles'

/** Whether the store is open and until or from when, in the store's own time (`useHours().status`). */
export const StatusLine = ({ status }) => {
  const { text, rest } = statusParts(status)
  return (
    <Status>
      <Dot color={status.open ? 'success' : 'danger'} />
      <span><b>{text}</b>{rest}</span>
    </Status>
  )
}
