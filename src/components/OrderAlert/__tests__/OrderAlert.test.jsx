import React from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { markMomentSave } from '../../../ui/src/components/MomentControl/momentSave'
import { useEvent } from '~components/contexts/EventContext'
import { useConfig } from '~components/contexts/ConfigContext'

vi.unmock('@loadable/component')
vi.unmock('~ui/src/components/Confirm')
vi.unmock('~ui/utils')

let OrderAlert
let apiText
beforeAll(async () => {
  ;({ OrderAlert, apiText } = await import('../index'))
})
afterEach(() => markMomentSave(false))

const renderAlert = (content, props) => renderWithProviders(
  <OrderAlert open title='Error' content={content} onAccept={vi.fn()} onClose={vi.fn()} {...props} />
)

// implementation notesthe rejected time showed an empty bullet
describe('OrderAlert', () => {
  it.each([
    ['a text', ['Selected time is unavailable']],
    ['a { code, message }', [{ code: 'INVALID_MOMENT', message: 'Selected time is unavailable' }]]
  ])('shows the reason of %s rejection', async (_name, content) => {
    const { findByText } = renderAlert(content)
    expect(await findByText('Selected time is unavailable')).toBeInTheDocument()
  })

  it('a rejected time with no reason says the time was not saved', async () => {
    markMomentSave(true)
    const { findByText } = renderAlert([{ code: 'INVALID_MOMENT' }])
    expect(await findByText('We couldn\'t save that time. Choose another time or try again.')).toBeInTheDocument()
  })

  // implementation notesa 403 that is not JSON reaches the alert as the SDK's technical text when the
  // remote dictionary has no INVALID_JSON_RESPONSE; the code carries its own fallback
  it('a non-JSON response says the order could not be confirmed, even with an empty dictionary', async () => {
    const { findByText, queryByText } = renderAlert(['Invalid JSON response'])
    expect(await findByText('We couldn\'t confirm your order. Your cart and details are saved, please try again.')).toBeInTheDocument()
    expect(queryByText('Invalid JSON response')).not.toBeInTheDocument()
  })

  it('a reason that is not the technical text is left as it is', async () => {
    const { findByText } = renderAlert(['Selected time is unavailable', 'Invalid JSON response'])
    expect(await findByText('Selected time is unavailable')).toBeInTheDocument()
    expect(await findByText(/We couldn't confirm your order/)).toBeInTheDocument()
  })

  it('any other rejection with no reason is generic', async () => {
    const { findByText } = renderAlert([null])
    expect(await findByText('Something went wrong. Please try again.')).toBeInTheDocument()
  })

  it('what it says about the time is decided when it opens: a mark set later does not change an open alert, and closing it forgets it', async () => {
    const view = renderAlert([{ code: 'X' }], { open: false })
    markMomentSave(true)
    view.rerender(<OrderAlert open title='Error' content={[{ code: 'X' }]} onAccept={vi.fn()} onClose={vi.fn()} />)
    expect(await view.findByText('We couldn\'t save that time. Choose another time or try again.')).toBeInTheDocument()
    markMomentSave(false)
    view.rerender(<OrderAlert open={false} title='Error' content={[{ code: 'X' }]} onAccept={vi.fn()} onClose={vi.fn()} />)
    view.rerender(<OrderAlert open title='Error' content={[{ code: 'X' }]} onAccept={vi.fn()} onClose={vi.fn()} />)
    expect(await view.findByText('Something went wrong. Please try again.')).toBeInTheDocument()
  })

  // the store closed with the page open; the store page asks for it again
  it('a product refused for want of a menu says the store is closed (schedule, with preorders) and tells the store page, once per opening', async () => {
    const [events] = useEvent()
    events.emit.mockClear()
    const view = renderAlert(['Error adding product, no menus'])
    expect(await view.findByText('Store closed')).toBeInTheDocument()
    expect(view.getByText('The store is closed right now. Schedule your order for later to add it to your cart.')).toBeInTheDocument()
    expect(view.queryByText('Error')).toBeNull()
    view.rerender(<OrderAlert open title='Error' content={['Error adding product, no menus']} onAccept={vi.fn()} onClose={vi.fn()} />)
    expect(events.emit.mock.calls.filter(([name]) => name === 'menu_unavailable')).toHaveLength(1)
  })

  it('without preorders the refusal only says the store is closed', async () => {
    const [{ configs }] = useConfig()
    const saved = configs.preorder_status_enabled
    configs.preorder_status_enabled = { value: '0' }
    try {
      const view = renderAlert(['Error adding product, no menus'])
      expect(await view.findByText('The business is closed at the moment')).toBeInTheDocument()
      expect(view.queryByText(/Schedule your order/)).toBeNull()
    } finally {
      configs.preorder_status_enabled = saved
    }
  })

  // the SDK hands each text of an error as one of its models: its characters under '0', '1'…
  it('reads a text the SDK wrapped, for the refusal and for any other error', async () => {
    const wrap = (text) => ({ ...text.split(''), hidden: ['original', 'api', 'hidden'], original: {}, api: {} })
    const view = renderAlert([wrap('Selected time is unavailable')])
    expect(await view.findByText('Selected time is unavailable')).toBeInTheDocument()
    expect(apiText(wrap('Error adding product, no menus'))).toBe('Error adding product, no menus')
    expect(apiText('plain')).toBe('plain')
  })

  it('another error does not ask for the store again', () => {
    const [events] = useEvent()
    events.emit.mockClear()
    renderAlert(['Selected time is unavailable'])
    expect(events.emit).not.toHaveBeenCalledWith('menu_unavailable')
  })
})
