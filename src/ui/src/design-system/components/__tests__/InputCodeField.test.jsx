import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { ThemeProvider } from 'styled-components'
import { THEMES } from '../../preview/themes'
import { componentVars } from '../../lib/componentVars'
import { InputCodeField } from '../InputCodeField'

// jsdom does not compile Tailwind: classes, attributes, variables and behavior only.
const defaults = THEMES[0].theme
const draw = (element, theme = defaults) => render(<ThemeProvider theme={theme}>{element}</ThemeProvider>)
const Controlled = ({ onChange = () => {}, ...props }) => {
  const [value, setValue] = React.useState('')
  return <InputCodeField value={value} onChange={(next) => { setValue(next); onChange(next) }} {...props} />
}
const slots = (view) => [...view.container.querySelectorAll('[data-slot=input-code-slot]')]

describe('InputCodeField', () => {
  it('is one numeric one-time-code field with a box for each digit behind it', () => {
    const view = draw(<InputCodeField length={6} />)
    const field = view.getByRole('textbox', { name: 'Verification Code' })
    expect(view.getAllByRole('textbox')).toHaveLength(1)
    expect(field.getAttribute('inputmode')).toBe('numeric')
    expect(field.getAttribute('autocomplete')).toBe('one-time-code')
    expect(slots(view)).toHaveLength(6)
    slots(view).forEach((slot) => expect(slot.getAttribute('aria-hidden')).toBe('true'))
  })

  it('draws the `code` size of components.input on the row, as InputCode does', () => {
    const view = draw(<InputCodeField length={4} />)
    const row = view.container.querySelector('[data-slot=input-code]')
    const expected = componentVars(defaults, 'input', { variant: 'default', size: 'code', radius: 'md' })
    for (const [name, value] of Object.entries(expected)) expect(row.style.getPropertyValue(name)).toBe(value)
    expect(row.style.getPropertyValue('--ui-code-length')).toBe('4')
  })

  it('shows each digit in its box and keeps only digits, up to its length', () => {
    const onChange = vi.fn()
    const view = draw(<Controlled length={6} onChange={onChange} />)
    const field = view.getByRole('textbox')
    fireEvent.change(field, { target: { value: '12a3' } })
    expect(slots(view).map((slot) => slot.textContent)).toEqual(['1', '2', '3', '', '', ''])
    fireEvent.change(field, { target: { value: '123 456 789' } })
    expect(onChange).toHaveBeenLastCalledWith('123456')
    expect(slots(view).map((slot) => slot.textContent).join('')).toBe('123456')
  })

  it('takes a paste and corrects with the keyboard like any text field', () => {
    const view = draw(<Controlled length={4} />)
    const field = view.getByRole('textbox')
    fireEvent.change(field, { target: { value: '1234' } })
    fireEvent.change(field, { target: { value: '123' } })
    expect(field.value).toBe('123')
    expect(slots(view).map((slot) => slot.textContent)).toEqual(['1', '2', '3', ''])
  })

  it('a whole code pasted replaces what the field holds, even when it is full; a shorter paste goes where the caret is', () => {
    const onChange = vi.fn()
    const view = draw(<Controlled length={6} onChange={onChange} />)
    const field = view.getByRole('textbox')
    const paste = (text) => fireEvent.paste(field, { clipboardData: { getData: () => text } })
    fireEvent.change(field, { target: { value: '111111' } })
    paste('123 456')
    expect(onChange).toHaveBeenLastCalledWith('123456')
    expect(slots(view).map((slot) => slot.textContent).join('')).toBe('123456')
    // a longer text is cut to the code's length; a shorter one is left to the browser, which writes it at the caret
    paste('654321789')
    expect(onChange).toHaveBeenLastCalledWith('654321')
    onChange.mockClear()
    paste('12')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('marks the box that takes the next digit while the field has the focus, and not before', () => {
    const view = draw(<Controlled length={4} />)
    const field = view.getByRole('textbox')
    expect(slots(view).some((slot) => slot.hasAttribute('data-active'))).toBe(false)
    fireEvent.focus(field)
    fireEvent.change(field, { target: { value: '12' } })
    expect(slots(view).map((slot) => slot.hasAttribute('data-active'))).toEqual([false, false, true, false])
    fireEvent.blur(field)
    expect(slots(view).some((slot) => slot.hasAttribute('data-active'))).toBe(false)
  })

  it('names the problem on the field and every box, and takes its own name', () => {
    const view = draw(<InputCodeField length={4} invalid aria-describedby='why' label='Phone code' />)
    const field = view.getByRole('textbox', { name: 'Phone code' })
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(field.getAttribute('aria-describedby')).toBe('why')
    slots(view).forEach((slot) => expect(slot.getAttribute('aria-invalid')).toBe('true'))
  })
})
