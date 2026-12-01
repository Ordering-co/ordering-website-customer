import React from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { SearchScreen } from '../SearchScreen'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'

const DISHES = ['Soup of the day', 'Miso soup', 'Soup dumplings', 'Sourdough', 'Tomato soup']
const suggest = (term) => [
  { title: 'Products', items: DISHES.filter((d) => d.toLowerCase().includes(term.toLowerCase())).map((label) => ({ label, sub: '£ 5,00' })) },
  { title: 'Categories', items: [] }
]
const count = (term) => DISHES.filter((d) => d.toLowerCase().includes(term.toLowerCase())).length

const draw = (props = {}) => {
  const onSubmit = vi.fn()
  const onClose = vi.fn()
  renderWithProviders(<SearchScreen placeholder='Search Products' scope='test' suggest={suggest} count={count} onSubmit={onSubmit} onClose={onClose} {...props} />)
  return { onSubmit, onClose, field: screen.getByRole('searchbox') }
}

describe('SearchScreen (implementation notes, option B)', () => {
  beforeEach(() => window.localStorage.clear())

  it('groups at most 3 rows each and offers «See results (n)» with the real count', () => {
    const { field } = draw()
    fireEvent.change(field, { target: { value: 'soup' } })
    expect(screen.getByRole('heading', { name: 'Products' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Categories' })).toBeNull()
    expect(screen.getAllByRole('button').filter((b) => b.getAttribute('data-doc-control') === 'search-screen-suggestion')).toHaveLength(3)
    expect(screen.getByRole('button', { name: /See results \(4\)/ })).toBeInTheDocument()
  })

  it('Enter submits, keeps the term in the recents and closes', () => {
    const { field, onSubmit, onClose } = draw()
    fireEvent.change(field, { target: { value: ' miso ' } })
    fireEvent.submit(field.closest('form'))
    expect(onSubmit).toHaveBeenCalledWith('miso')
    expect(onClose).toHaveBeenCalled()
    expect(JSON.parse(window.localStorage.getItem('ordering_recent_searches:test'))).toEqual(['miso'])
  })

  it('empty, it shows the recents of its scope; a recent searches it again; Clear empties them', () => {
    window.localStorage.setItem('ordering_recent_searches:test', JSON.stringify(['bagel', 'latte']))
    const { onSubmit } = draw()
    fireEvent.click(screen.getByRole('button', { name: 'bagel' }))
    expect(onSubmit).toHaveBeenCalledWith('bagel')
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.queryByRole('button', { name: 'latte' })).toBeNull()
  })

  it('one clear inside the field and «Cancel» that closes without searching', () => {
    const { field, onSubmit, onClose } = draw({ initialValue: 'soup' })
    expect(screen.getAllByRole('button', { name: 'Clear' })).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(field.value).toBe('')
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('nothing matches: says so and offers to type another; a row with onSelect runs it instead of searching', () => {
    const onSelect = vi.fn()
    const { field, onSubmit } = draw({ suggest: (term) => term === 'pan' ? [{ title: 'Stores', items: [{ label: 'Panera', onSelect }] }] : [], count: () => 0 })
    fireEvent.change(field, { target: { value: 'zzz' } })
    expect(screen.getByRole('heading', { name: /Nothing matches “zzz”/ })).toBeInTheDocument()
    fireEvent.change(field, { target: { value: 'pan' } })
    // the typed part is a <mark>: jsdom names the row «Pan era»
    fireEvent.click(screen.getAllByRole('button').find((b) => b.textContent === 'Panera'))
    expect(onSelect).toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('an error keeps the text and still lets the customer search', () => {
    const onRetry = vi.fn()
    const { field, onSubmit } = draw({ status: 'error', onRetry })
    fireEvent.change(field, { target: { value: 'soup' } })
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Search anyway' }))
    expect(onSubmit).toHaveBeenCalledWith('soup')
  })
})

describe('SearchScreen, simple list (option A)', () => {
  beforeEach(() => window.localStorage.clear())
  const BY_TYPE = (term) => [
    { title: 'Stores', items: ['Soup Place', 'Soup Two', 'Soup Three', 'Soup Four'].map((label) => ({ label })) },
    { title: 'Dishes', items: DISHES.filter((d) => d.toLowerCase().includes(term.toLowerCase())).map((label) => ({ label, sub: 'Soup Place' })) }
  ]
  const suggestions = () => screen.getAllByRole('button').filter((b) => b.getAttribute('data-doc-control') === 'search-screen-suggestion')

  it('one list without group titles: «Search “term”» first, then at most six suggestions, and no results button', () => {
    const { field } = draw({ variant: 'list', suggest: BY_TYPE })
    fireEvent.change(field, { target: { value: 'soup' } })
    expect(screen.queryByRole('heading', { name: 'Stores' })).toBeNull()
    expect(screen.queryByRole('button', { name: /See results/ })).toBeNull()
    expect(suggestions()).toHaveLength(6)
    expect(screen.getByRole('button', { name: 'Search “soup”' })).toBeInTheDocument()
  })

  it('the first row searches, as Enter does', () => {
    const { field, onSubmit, onClose } = draw({ variant: 'list' })
    fireEvent.change(field, { target: { value: 'miso' } })
    fireEvent.click(screen.getByRole('button', { name: 'Search “miso”' }))
    expect(onSubmit).toHaveBeenCalledWith('miso')
    expect(onClose).toHaveBeenCalled()
  })

  it('an arrow goes back instead of «Cancel»; one clear inside the field; the arrow of a row copies it into the field', () => {
    const { field, onClose, onSubmit } = draw({ variant: 'list', initialValue: 'so' })
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Clear' })).toHaveLength(1)
    fireEvent.click(screen.getAllByRole('button', { name: /Use “/ })[0])
    expect(field.value).toBe('Soup of the day')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(onClose).toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('an error keeps the text and the row still searches; nothing matching says so', () => {
    const onRetry = vi.fn()
    const { field, onSubmit } = draw({ variant: 'list', status: 'error', onRetry })
    fireEvent.change(field, { target: { value: 'soup' } })
    expect(screen.queryByRole('button', { name: 'Search anyway' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Search “soup”' }))
    expect(onSubmit).toHaveBeenCalledWith('soup')
  })

  it('nothing matches: the row is still there', () => {
    const { field } = draw({ variant: 'list', suggest: () => [], count: () => 0 })
    fireEvent.change(field, { target: { value: 'zzz' } })
    expect(screen.getByRole('heading', { name: /Nothing matches “zzz”/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Search “zzz”' })).toBeInTheDocument()
  })

  it('empty, it brings the recents like the grouped screen', () => {
    window.localStorage.setItem('ordering_recent_searches:test', JSON.stringify(['bagel']))
    draw({ variant: 'list' })
    expect(screen.getByRole('button', { name: 'bagel' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Search “/ })).toBeNull()
  })
})

// A screen opened without a `variant` (a trigger that is not a SearchField: an icon button, a chip) follows the theme too
describe('SearchScreen without a variant', () => {
  const themed = (layout) => themeWithValues((values) => {
    values.components.search_bar.base.layout = layout
    return values
  })
  const drawThemed = (layout) => renderWithProviders(<SearchScreen placeholder='Search' scope='test' suggest={suggest} onSubmit={vi.fn()} onClose={vi.fn()} />, { theme: themed(layout) })

  it.each([['grouped', 'Cancel', 'Back'], ['list', 'Back', 'Cancel'], ['dropdown', 'Back', 'Cancel']])('theme layout %s: has «%s» and not «%s» (the dropdown has no field to hang from, so it is the simple list)', (layout, has, hasNot) => {
    drawThemed(layout)
    expect(screen.getByRole('button', { name: has })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: hasNot })).toBeNull()
  })
})
