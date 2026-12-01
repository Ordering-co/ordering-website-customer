import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { DeliveryTooltipAnchor } from '~ui/src/components/Cart/styles'
import { SavedAddressChoices } from '~ui/src/components/SavedAddressItem'
import { Button } from '~ui/src/design-system/components/Button'
import { AccordionTrigger } from '~ui/src/design-system/components/Accordion'
import { Popover, PopoverContent, PopoverTrigger } from '~ui/src/design-system/components/Popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '~ui/src/design-system/components/Tooltip'
import { THEMES } from '~ui/src/design-system/preview/themes'

const Scene = () => {
  const [edited, setEdited] = useState(0)
  const [presses, setPresses] = useState(0)
  const [expanded, setExpanded] = useState(false)
  return (
    <main style={{ display: 'grid', gap: 16, maxWidth: 320 }}>
      <SavedAddressChoices
        aria-label='Addresses'
        options={[{
          key: 'home',
          address: { id: 1, address: '123 Main St' },
          label: 'Home',
          itemProps: { 'data-testid': 'address' },
          actions: [{ control: 'edit', label: 'Edit address', icon: 'edit', onClick: () => setEdited(count => count + 1) }]
        }]}
      />
      <output data-testid='edits'>{edited}</output>
      <DeliveryTooltipAnchor tabIndex={0} aria-describedby='delivery-tip' data-testid='delivery-info'>
        Delivery information
        <span id='delivery-tip' className='delivery-tooltip-bubble' role='tooltip'>Free delivery</span>
      </DeliveryTooltipAnchor>
      <AccordionTrigger expanded={expanded} onClick={() => setExpanded(value => !value)}>Order time</AccordionTrigger>
      <Popover>
        <PopoverTrigger render={<Button />}>Open cart</PopoverTrigger>
        <PopoverContent aria-label='Cart'>Cart contents</PopoverContent>
      </Popover>
      <Tooltip>
        <TooltipTrigger delay={0} render={<Button onClick={() => setPresses(count => count + 1)} />}>
          Connection status
        </TooltipTrigger>
        <TooltipContent>Server information</TooltipContent>
      </Tooltip>
      <output data-testid='presses'>{presses}</output>
    </main>
  )
}

window.mountTouchHover = (id) => {
  const { theme } = THEMES.find(entry => entry.id === id)
  createRoot(document.body.appendChild(document.createElement('div'))).render(
    <ThemeProvider theme={theme}><Scene /></ThemeProvider>
  )
}
