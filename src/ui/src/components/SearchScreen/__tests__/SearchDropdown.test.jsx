import React from 'react'
import { describe, expect, it, vi, beforeEach, beforeAll } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { defaultTheme as schemaDefaultTheme, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { SearchField } from '..'
import { SearchDropdown } from '../SearchDropdown'

// The dropdown layout: the field stays on the page and the suggestions open in a listbox under it.
vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
beforeAll(() => whenLoaded())
beforeEach(() => window.localStorage.clear())

const DISHES = ['Soup of the day', 'Miso soup', 'Soup dumplings', 'Sourdough', 'Tomato soup']
const suggest = (term) => [
  { title: 'Products', items: DISHES.filter((d) => d.toLowerCase().includes(term.toLowerCase())).map((label) => ({ label, sub: '£ 5,00' })) },
  { title: 'Categories', items: [] }
]

const draw = (props = {}) => {
  const onSearch = vi.fn()
  const onOpenChange = vi.fn()
  renderWithProviders(<SearchDropdown placeholder='Search Products' scope='test' suggest={suggest} onSearch={onSearch} onOpenChange={onOpenChange} {...props} />)
  return { onSearch, onOpenChange, field: screen.getByRole('combobox') }
}
const type = (field, value) => {
  fireEvent.focus(field)
  fireEvent.change(field, { target: { value } })
}

describe('SearchDropdown', () => {
  it('is a combobox: typing opens a listbox of the suggestions grouped, at most three each, with the page still there', () => {
    const { field } = draw()
    expect(field).toHaveAttribute('aria-expanded', 'false')
    type(field, 'soup')
    expect(field).toHaveAttribute('aria-expanded', 'true')
    const list = screen.getByRole('listbox', { name: 'Suggestions' })
    expect(field).toHaveAttribute('aria-controls', list.id)
    expect(screen.getByRole('group', { name: 'Products' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Categories' })).toBeNull()
    expect(screen.getAllByRole('option')).toHaveLength(3)
    expect(screen.queryByRole('dialog', { hidden: false })).toBeNull()
  })

  it('the arrows walk the rows through aria-activedescendant and Enter applies the active one and closes the menu', () => {
    const { field, onSearch } = draw()
    type(field, 'soup')
    expect(field).not.toHaveAttribute('aria-activedescendant')
    fireEvent.keyDown(field, { key: 'ArrowDown' })
    fireEvent.keyDown(field, { key: 'ArrowDown' })
    const second = screen.getAllByRole('option')[1]
    expect(second).toHaveAttribute('aria-selected', 'true')
    expect(field).toHaveAttribute('aria-activedescendant', second.id)
    fireEvent.keyDown(field, { key: 'ArrowUp' })
    fireEvent.keyDown(field, { key: 'ArrowUp' })
    expect(field).toHaveAttribute('aria-activedescendant', screen.getAllByRole('option')[2].id)
    fireEvent.keyDown(field, { key: 'ArrowDown' })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(onSearch).toHaveBeenCalledWith('Soup of the day')
    expect(field).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(JSON.parse(window.localStorage.getItem('ordering_recent_searches:test'))).toEqual(['Soup of the day'])
  })

  it('Enter with no row chosen applies what was typed, saves it in the recents and closes the menu', () => {
    const { field, onSearch } = draw()
    type(field, ' miso ')
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(onSearch).toHaveBeenCalledWith('miso')
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(JSON.parse(window.localStorage.getItem('ordering_recent_searches:test'))).toEqual(['miso'])
  })

  it('Escape closes the menu and a blur does too, so nothing stays over the page', () => {
    const { field, onOpenChange } = draw()
    type(field, 'soup')
    fireEvent.keyDown(field, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
    fireEvent.change(field, { target: { value: 'sou' } })
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    fireEvent.blur(field)
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(onOpenChange.mock.calls.map(([open]) => open)).toEqual([true, false, true, false])
  })

  it('a row with onSelect runs it instead of searching; clicking a row does not take the focus', () => {
    const onSelect = vi.fn()
    const { field, onSearch } = draw({ suggest: () => [{ title: 'Stores', items: [{ label: 'Panera', onSelect }] }] })
    type(field, 'pan')
    const row = screen.getByRole('option')
    expect(fireEvent.mouseDown(row)).toBe(false)
    fireEvent.click(row)
    expect(onSelect).toHaveBeenCalled()
    expect(onSearch).not.toHaveBeenCalled()
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('empty, it offers the recents of its scope and the popular terms; a recent searches again; Clear empties them', () => {
    window.localStorage.setItem('ordering_recent_searches:test', JSON.stringify(['bagel', 'latte']))
    const { field, onSearch } = draw({ popular: ['Pizza'] })
    fireEvent.focus(field)
    expect(screen.getByRole('group', { name: 'Recent searches' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Popular' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('option', { name: 'Pizza' }))
    expect(onSearch).toHaveBeenCalledWith('Pizza')
    fireEvent.focus(field)
    fireEvent.click(screen.getByRole('option', { name: 'Clear' }))
    expect(screen.queryByRole('option', { name: 'latte' })).toBeNull()
  })

  it('one X: it clears the field and removes the applied search, and the field keeps the focus', () => {
    const { field, onSearch } = draw({ search: 'soup' })
    expect(field).toHaveValue('soup')
    expect(screen.getAllByRole('button', { name: 'Clear' })).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(field).toHaveValue('')
    expect(onSearch).toHaveBeenCalledWith('')
    expect(field).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull()
  })

  it('follows a search applied from outside', () => {
    const onSearch = vi.fn()
    const { rerender } = renderWithProviders(<SearchDropdown placeholder='Search' search='a' onSearch={onSearch} />)
    rerender(<SearchDropdown placeholder='Search' search='pizza' onSearch={onSearch} />)
    expect(screen.getByRole('combobox')).toHaveValue('pizza')
  })

  it('nothing matching and an error say so in the panel, and the typed text can still be searched', () => {
    const onRetry = vi.fn()
    const first = draw({ suggest: () => [] })
    type(first.field, 'zzz')
    expect(screen.getByText(/Nothing matches “zzz”/)).toBeInTheDocument()
    // the listbox still opens, with the row that searches the typed text
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Search “zzz”'])
    fireEvent.click(screen.getByRole('option', { name: 'Search “zzz”' }))
    expect(first.onSearch).toHaveBeenCalledWith('zzz')
    expect(screen.queryByRole('listbox')).toBeNull()
    document.body.innerHTML = ''
    const second = draw({ status: 'error', onRetry })
    type(second.field, 'soup')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalled()
  })
})

describe('SearchField picks its layout from the theme', () => {
  const themed = (desktop) => themeWithValues((values) => {
    values.components.search_bar.base.layout = desktop
    return values
  })
  const draw = (theme) => renderWithProviders(<SearchField placeholder='Search' scope='test' suggest={suggest} onSearch={vi.fn()} />, { theme })

  it('the schema\'s default on a computer is the dropdown: the field is the combobox', async () => {
    draw(schemaDefaultTheme)
    expect(await screen.findByRole('combobox')).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('a theme that chooses grouped: a read-only field that opens the full screen', async () => {
    draw(themed('grouped'))
    expect(screen.queryByRole('combobox')).toBeNull()
    fireEvent.click(screen.getByRole('textbox'))
    expect(await screen.findByRole('searchbox')).toBeInTheDocument()
  })

  it('list: the full screen with the back arrow', async () => {
    draw(themed('list'))
    fireEvent.click(screen.getByRole('textbox'))
    await screen.findByRole('searchbox')
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument()
  })

  it('dropdown: the field is the combobox itself and no screen opens', async () => {
    draw(themed('dropdown'))
    const field = await screen.findByRole('combobox')
    fireEvent.focus(field)
    fireEvent.change(field, { target: { value: 'soup' } })
    await waitFor(() => expect(screen.getByRole('listbox')).toBeInTheDocument())
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('dropdown on a phone is the grouped screen', async () => {
    const width = window.innerWidth
    window.innerWidth = 390
    try {
      draw(themed('dropdown'))
      expect(screen.queryByRole('combobox')).toBeNull()
      fireEvent.click(screen.getByRole('textbox'))
      await screen.findByRole('searchbox')
      expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
    } finally {
      window.innerWidth = width
    }
  })
})
