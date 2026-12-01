import React, { useRef, useState } from 'react'
import loadable from '@loadable/component'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Input } from '~ui/src/design-system/components/Input'
import { Icon } from '~ui/src/design-system/components/Icon'
import { lazyRetry } from '~/components/LazyRetry'
import { TriggerBox } from './styles'
import { SEARCH_LAYOUT_DROPDOWN, searchLayout } from './searchLayout'

// The screen loads when it is opened: the pages that show a search keep their chunk small
export const LazySearchScreen = loadable(() => lazyRetry(() => import('./SearchScreen')).then((m) => m.SearchScreen))

// The dropdown layout (computers) is its own chunk: a site that keeps the full screens never loads it
const LazySearchDropdown = loadable(() => lazyRetry(() => import('./SearchDropdown')).then((m) => m.SearchDropdown))

// iOS raises the keyboard only for a focus inside the tap: a field focused there keeps it up while the screen loads
// and moves the focus to its own field (nothing is typed in it). shortcut: 16px so iOS does not zoom; a theme value is not needed for an invisible field.
const holdKeyboard = () => {
  if (!window.matchMedia?.('(pointer: coarse)')?.matches) return
  const holder = document.createElement('input')
  holder.setAttribute('aria-hidden', 'true')
  holder.setAttribute('tabindex', '-1')
  holder.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;pointer-events:none'
  document.body.appendChild(holder)
  holder.focus({ preventScroll: true })
  setTimeout(() => holder.remove(), 1500)
}

/**
 * A search field that opens the search screen (SearchScreen, implementation notes) or, when the theme chooses the dropdown
 * layout on a computer, becomes the field of a dropdown under it (SearchDropdown): `searchLayout` reads the theme's
 * choice, one for every search field of the site. The screen shows the search that is applied (or
 * the placeholder) and an X that removes it; a tap or Enter opens the screen, which calls `onSearch(term)` when the
 * customer searches. Everything else (`scope`, `suggest`, `count`, `popular`, `status`, `onRetry`, `title`,
 * `minLength`) goes to the screen. A drop-in for the inline SearchBar: `onSearch` and `search` keep their meaning, but
 * the search is applied on submit, not on every key. `label` names the field when the placeholder is an example.
 */
export const SearchField = (props) => {
  const layout = searchLayout(useTheme())
  // the closed field is the same one (read-only) while the dropdown's chunk loads
  return layout === SEARCH_LAYOUT_DROPDOWN
    ? <LazySearchDropdown fallback={<SearchTrigger {...props} layout='grouped' />} {...props} />
    : <SearchTrigger {...props} layout={layout} />
}

const SearchTrigger = ({ search = '', onSearch, placeholder, label, dataDocControl = 'search-field', onOpenChange, layout, ...screen }) => {
  const [, t] = useLanguage()
  const [open, setOpen] = useState(false)
  const trigger = useRef(null)
  const value = search || ''
  // `label`: the field's accessible name when the placeholder is an example, not a name
  const name = label || placeholder || t('SEARCH', 'Search')

  const toggle = (next) => {
    setOpen(next)
    onOpenChange?.(next)
  }
  const openScreen = () => {
    holdKeyboard()
    toggle(true)
  }

  return (
    <TriggerBox data-doc-control={dataDocControl}>
      <Input
        ref={trigger}
        component='search_bar'
        type='text'
        readOnly
        name='search'
        aria-haspopup='dialog'
        aria-label={value ? `${name}: ${value}` : name}
        placeholder={placeholder}
        value={value}
        onClick={openScreen}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            openScreen()
          }
        }}
        suffix={<Icon name='search' />}
        clear={value ? { label: t('SEARCH_SCREEN_REMOVE', 'Remove search'), onClick: () => onSearch?.(''), icon: <Icon name='close' /> } : undefined}
      />
      {open && (
        <LazySearchScreen
          title={label}
          {...screen}
          placeholder={placeholder}
          initialValue={value}
          onSubmit={onSearch}
          variant={layout}
          onClose={() => toggle(false)}
          finalFocus={trigger}
        />
      )}
    </TriggerBox>
  )
}
