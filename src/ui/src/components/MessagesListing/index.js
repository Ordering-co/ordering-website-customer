import React from 'react'
import { useTheme } from 'styled-components'
import loadable from '@loadable/component'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { themeControlHeight, themeSpace } from '~/utils/themeTokens'
import { MESSAGES_PAGE_TEMPLATE_CLASSIC, messagesPageTemplate } from './messagesPageTemplate'
import { MessagesListingContainer } from './styles'
import { lazyRetry } from '~/components/LazyRetry'

// What the page shows while its design loads: the list's rows
const PageSkeleton = () => {
  const theme = useTheme()
  return (
    <MessagesListingContainer data-doc-section='messages-inbox'>
      <Skeleton height={themeControlHeight(theme, 'choice')} count={4} style={{ marginBottom: themeSpace(theme, 'md') }} />
    </MessagesListingContainer>
  )
}

// The two designs of the messages page load when the theme asks for one: only that one travels to the browser.
const designs = { fallback: <PageSkeleton /> }
const ClassicMessages = loadable(() => lazyRetry(() => import('./layouts/ClassicMessages')), designs)
const ContextMessages = loadable(() => lazyRetry(() => import('./layouts/ContextMessages')), designs)

// The messages page (`/messages`): the design is the theme's (`components.messages_page.base.template`).
export const MessagesListing = (props) => {
  const theme = useTheme()
  const Design = messagesPageTemplate(theme) === MESSAGES_PAGE_TEMPLATE_CLASSIC ? ClassicMessages : ContextMessages
  return <Design {...props} />
}
