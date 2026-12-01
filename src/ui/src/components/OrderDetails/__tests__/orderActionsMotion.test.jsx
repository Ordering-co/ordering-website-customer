import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '~ui/src/design-system/components/Button'
import { cssFor, injectedCss, renderWith, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { ActionRow } from '../designStyles'
import { ActionsSection } from '../ActionsSection'

// The order's actions (store, messages, phone) are IconButtons of the theme:
// the row around them stays still, but not the buttons, which keep the
// button's motion (components.button.base.animated / speed).
describe('OrderDetails: the action buttons keep the theme motion', () => {
  it('an animated button fades its states and the row does not stop it', () => {
    const theme = themeWithValues((values) => {
      values.tokens.motion_style.enabled = true
      values.components.button.base.animated = true
      values.components.button.base.speed = 150
    })
    const { getByRole } = renderWith(theme, (
      <ActionsSection
        actionType='business'
        order={{}}
        businessData={{ slug: 'store' }}
        handleBusinessRedirect={vi.fn()}
        showMessages
        setOpenMessages={vi.fn()}
        readMessages={vi.fn()}
        setUnreadAlert={vi.fn()}
      />
    ))
    const button = getByRole('button', { name: 'Messages' })
    const row = button.parentElement.parentElement
    const css = injectedCss().replace(/\s+/g, ' ')
    const escape = (cls) => cls.replace(/[-]/g, '\\-')

    // the button's own state motion, at the theme's speed
    expect(button.style.getPropertyValue('--ui-button-motion-duration')).toBe('150ms')
    expect(button).toHaveClass('ui:motion-safe:transition-[color,background-color,border-color,box-shadow]')

    // no rule of the row reaches its children with a transition
    const rowClasses = [...row.classList].map(escape).join('|')
    const childRules = css.split('}').filter((rule) => new RegExp(`\\.(${rowClasses})[^{]*> ?\\*`).test(rule))
    expect(childRules.join('}')).not.toMatch(/transition/)
  })
})

const actions = (props) => (
  <ActionsSection
    actionType='business'
    order={{ business: { phone: '555' } }}
    businessData={{ slug: 'store' }}
    handleBusinessRedirect={vi.fn()}
    setOpenMessages={vi.fn()}
    readMessages={vi.fn()}
    unreadAlert={{}}
    setUnreadAlert={vi.fn()}
    showMessages
    showPhone
    labeled
    bare
    {...props}
  />
)

describe('OrderDetails: action buttons stay in their own cells', () => {
  it('wraps store, message, call and help without dropping the cell', () => {
    const theme = themeWithValues()
    const { getByRole, getByTestId } = renderWith(theme, (
      <ActionRow data-testid='order-actions'>
        {actions()}
        <div>
          <Button type='button'>Help</Button>
        </div>
      </ActionRow>
    ))
    expect(getByRole('button', { name: 'Go to store' })).toBeTruthy()
    expect(getByRole('button', { name: 'Message the store' })).toBeTruthy()
    expect(getByRole('button', { name: 'Call' })).toBeTruthy()
    expect(getByRole('button', { name: 'Help' })).toBeTruthy()

    const rowCss = cssFor(getByTestId('order-actions')).replace(/\s+/g, ' ')
    expect(rowCss).toMatch(/flex-wrap:\s*wrap/)
    expect(rowCss).not.toMatch(/display:\s*contents/)
    expect(rowCss).toMatch(/flex:\s*0\s+0\s+auto/)
    expect(rowCss).toMatch(/min-inline-size:\s*44px/)
    expect(rowCss).toMatch(/min-block-size:\s*44px/)
  })

  it('omits phone and messages without an empty cell', () => {
    const theme = themeWithValues()
    const { getByRole, queryByRole } = renderWith(theme, (
      <ActionRow>
        {actions({ showMessages: false, showPhone: false, order: { business: {} } })}
      </ActionRow>
    ))
    expect(getByRole('button', { name: 'Go to store' })).toBeTruthy()
    expect(queryByRole('button', { name: 'Message the store' })).toBeNull()
    expect(queryByRole('button', { name: 'Call' })).toBeNull()
  })
})
