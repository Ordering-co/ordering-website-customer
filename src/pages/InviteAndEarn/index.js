import React from 'react'
import { HelmetTags } from '../../components/HelmetTags'
import { InviteAndEarn as InviteAndEarnView } from '~ui/src/components/InviteAndEarn'

export const InviteAndEarn = (props) => (
  <>
    <HelmetTags page='invite_and_earn' />
    <InviteAndEarnView {...props} />
  </>
)

export default InviteAndEarn
