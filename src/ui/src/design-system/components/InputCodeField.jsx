import React from 'react'
import { useTheme } from 'styled-components'
import { hasOwnFocusBorder } from '~/utils/themeCss'
import { useLanguage } from '~components/contexts/LanguageContext'
import { cn } from '../lib/cn'
import { componentVars } from '../lib/componentVars'
import { inputVariants } from './Input'
import '../styles.css'
import './input-code-field.css'

const digitsOf = (text) => String(text ?? '').replace(/\D/g, '')

// The same row as InputCode: the boxes keep the theme's gap while there is room, below it the gap gives way first so each
// box stays at the 44px touch floor, and only then do the boxes narrow (six fit a 320px phone).
const ROW = [
  'ui:relative ui:flex ui:justify-center',
  /* touch-target */ 'ui:[--ui-code-target:44px]',
  'ui:gap-x-[clamp(0px,calc((100%-var(--ui-code-length)*var(--ui-code-target))/var(--ui-code-gaps)),var(--ui-input-gap))]'
]
// The box that shows one digit: the field's look (`components.input`, its `code` size), the digit centered. The box that
// has the caret carries the theme's focus ring (the text field itself is invisible).
const SLOT = 'ui:flex ui:items-center ui:justify-center ui:w-(--ui-input-width) ui:min-w-[0] ui:shrink ui:px-none'
// The one real field: over every box, its text unseen, so a tap anywhere lands in it. On a phone its text is never under
// 16 px (iOS zooms below it) and it takes the code size's text.
const FIELD = [
  'ui:absolute ui:inset-none ui:size-full ui:m-none ui:p-none ui:bg-transparent ui:border-none ui:outline-none ui:cursor-text ui:opacity-0',
  'ui:text-(length:--ui-input-text-size) ui:max-mobile:text-[length:max(var(--ui-input-text-size),var(--ui-field-min-text))]'
]

/**
 * A verification code in ONE field drawn as a row of boxes (slots): a single `<input>` that takes a paste, the phone's
 * one-time-code autofill and the keyboard (Backspace corrects the last digit), with a box for each digit behind it. Its
 * look is the `code` size of `components.input`, the same as `InputCode`'s boxes.
 *
 * - `value` / `onChange(code)`: the digits as one string with no gaps. Without `value` it keeps its own. Anything that is
 *   not a digit is dropped, and a code longer than `length` is cut.
 * - `label` names the field (`Verification Code` by default). `invalid` marks the field and every box: name the message
 *   with `aria-describedby`. `autoFocus` focuses the field. `disabled` is the native one.
 * - `ref` is the `<input>`.
 */
export const InputCodeField = React.forwardRef(({
  length = 6, value, defaultValue = '', onChange, invalid, disabled, autoFocus, label,
  className, style, 'aria-describedby': describedBy, ...props
}, ref) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const [own, setOwn] = React.useState(() => digitsOf(defaultValue))
  const [focused, setFocused] = React.useState(false)
  const code = digitsOf(value ?? own).slice(0, length)
  const name = label ?? t('VERIFICATION_CODE', 'Verification Code')

  const vars = componentVars(theme, 'input', { variant: 'default', size: 'code', radius: 'md' })
  const sides = vars['--ui-input-border-sides'] === 'bottom' ? 'bottom' : 'all'
  const boxClasses = inputVariants({ sides, ownFocus: hasOwnFocusBorder(vars['--ui-input-border'], vars['--ui-input-focus-border']) })
  const active = Math.min(code.length, length - 1)

  const commit = (next) => {
    if (value === undefined) setOwn(next)
    onChange?.(next)
  }
  const change = (event) => commit(digitsOf(event.target.value).slice(0, length))
  // A whole code that is pasted replaces what the field holds (a field that is full, after a wrong code, would otherwise cut the
  // new code off its end); a shorter text is a paste like any other, where the caret is.
  const paste = (event) => {
    props.onPaste?.(event)
    const pasted = digitsOf(event.clipboardData?.getData('text'))
    if (event.defaultPrevented || pasted.length < length) return
    event.preventDefault()
    commit(pasted.slice(0, length))
  }

  return (
    <div
      data-slot='input-code'
      data-single=''
      style={{ ...vars, '--ui-code-length': length, '--ui-code-gaps': Math.max(1, length - 1), ...style }}
      className={cn(ROW, className)}
    >
      {Array.from({ length }, (_, index) => (
        <span
          key={index}
          aria-hidden='true'
          data-slot='input-code-slot'
          data-active={focused && !disabled && index === active ? '' : undefined}
          aria-invalid={invalid || undefined}
          className={cn(boxClasses, SLOT)}
        >
          {code[index] ?? ''}
        </span>
      ))}
      <input
        {...props}
        ref={ref}
        data-slot='input'
        type='text'
        inputMode='numeric'
        pattern='[0-9]*'
        autoComplete='one-time-code'
        aria-label={name}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        disabled={disabled}
        autoFocus={autoFocus}
        value={code}
        onChange={change}
        onPaste={paste}
        onFocus={(event) => { setFocused(true); props.onFocus?.(event) }}
        onBlur={(event) => { setFocused(false); props.onBlur?.(event) }}
        className={cn(FIELD)}
      />
    </div>
  )
})
InputCodeField.displayName = 'InputCodeField'
