import React from 'react'
import { Inbox } from './Inbox'

// `context`: one row for each person (the store, the driver), the order's state pinned in the chat and, where there
// is room, the order in a column beside it.
const ContextMessages = (props) => <Inbox {...props} context />

export default ContextMessages
