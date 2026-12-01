import { describe, expect, it } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { pageSectionComponent } from '~ui/src/components/PageSections/registry'
import { useLiveSections } from '../useLiveSections'

// the home never loads the live sections; a page that has one loads them (and the Worker's render imports them itself).
// One file, one order: nothing here imports `..` (src/pages/PageSections) before the hook does.
const section = (type, extra = {}) => ({ id: type, type, order: 0, visible: true, settings: {}, text: {}, ...extra })

describe('useLiveSections', () => {
  it('a page with none of the live sections is ready at once and loads nothing', () => {
    const { result } = renderHook(() => useLiveSections([section('rich_text'), section('faq')]))
    expect(result.current.ready).toBe(true)
    expect(pageSectionComponent('store_finder')).toBeNull()
  })

  it('a section that is not visible does not ask for them', () => {
    const { result } = renderHook(() => useLiveSections([section('store_finder', { visible: false })]))
    expect(result.current.ready).toBe(true)
    expect(pageSectionComponent('store_finder')).toBeNull()
  })

  it('a page with one waits for the module, then they are all registered', async () => {
    const { result } = renderHook(() => useLiveSections([section('rich_text'), section('timeline')]))
    expect(result.current.ready).toBe(false)
    expect(result.current.failed).toBe(false)
    await waitFor(() => expect(result.current.ready).toBe(true), { timeout: 20000 })
    for (const type of ['store_finder', 'store_card', 'catering_menu', 'call_store', 'brand_numbers', 'timeline', 'steps']) {
      expect(pageSectionComponent(type)).not.toBeNull()
    }
  }, 30000)

  it('once registered, the next page is ready on its first render', () => {
    const { result } = renderHook(() => useLiveSections([section('steps')]))
    expect(result.current.ready).toBe(true)
  })
})
