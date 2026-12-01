import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { Button } from '~ui/src/design-system/components/Button'
import { NavigationBarContainer, bottomNavHeight } from '~ui/src/components/NavigationBar/styles'
import { Chat, MessagesContainer, MessagesLayoutWrapper, MessagesRightLayout, ProfileMessageHeader, SendForm } from '~ui/src/components/Messages/styles'
import { ListHeader, MessageContainer, MessagesListingContainer, OrderListContainer, OrderListItems, OrdersListContainer, Title } from '~ui/src/components/MessagesListing/styles'

const Inbox = () => {
  const [open, setOpen] = useState(false)
  return (
    <MessagesListingContainer>
      <OrderListItems>
        <ListHeader><Title>Messages</Title></ListHeader>
        <OrderListContainer>
          <OrdersListContainer>
            <Button onClick={() => setOpen(!open)}>Order 1</Button>
          </OrdersListContainer>
        </OrderListContainer>
      </OrderListItems>
      <MessageContainer>
        {open && (
          <MessagesContainer profileMessages>
            <MessagesLayoutWrapper profileMessages>
              <MessagesRightLayout profileMessages>
                <ProfileMessageHeader>Order 1 conversation</ProfileMessageHeader>
                <Chat id='chat' profileMessages>
                  {Array.from({ length: 40 }, (_, i) => <p key={i}>Message {i + 1}</p>)}
                </Chat>
                <SendForm><Button>Send message</Button></SendForm>
              </MessagesRightLayout>
            </MessagesLayoutWrapper>
          </MessagesContainer>
        )}
      </MessageContainer>
    </MessagesListingContainer>
  )
}

window.mountInbox = (themeId) => {
  const { theme } = THEMES.find(({ id }) => id === themeId)
  document.documentElement.style.setProperty('--header-height', theme.css.components.header.base.height)
  createRoot(document.body.appendChild(document.createElement('main'))).render(
    <ThemeProvider theme={theme}>
      <div aria-hidden='true' style={{ height: 'var(--header-height)' }} />
      <Inbox />
      {window.innerWidth < 576 && bottomNavHeight(theme) > 0 && <NavigationBarContainer>Navigation</NavigationBarContainer>}
    </ThemeProvider>
  )
}
