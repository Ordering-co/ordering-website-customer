import { useMemo, useState } from 'react'
import { useRecentSearches } from '~ui/src/components/BusinessListingSearch/useRecentSearches'

// The rows each group shows while typing
export const GROUP_MAX = 3
// The rows of the simple list (`list` layout), the group's rows one after the other
export const LIST_MAX = 6

/**
 * What every layout of the search shares (the full screens and the dropdown): the draft, the recent searches of the
 * `scope`, the `suggest(term)` groups (`[{ title, items }]`, an item `{ key, label, sub, image, icon, term,
 * onSelect }`, at most GROUP_MAX each), the optional `count(term)`, and what a search or a chosen row does.
 * `submit(value)` saves the term in the recents and calls `onSubmit(value)` then `onClose()`; an empty value on an
 * applied search (`initialValue`) removes it. `choose(item)` runs its `onSelect` (open a store) or submits its `term`.
 * `keepFocus` (the dropdown) leaves the focus in the field instead of lowering the keyboard.
 */
export const useSearchSession = ({ initialValue = '', scope, suggest, count, status = 'ready', minLength = 1, onSubmit, onClose, keepFocus = false, groupMax = GROUP_MAX }) => {
  const [draft, setDraft] = useState(initialValue || '')
  const [recents, recentsApi] = useRecentSearches(scope)
  const term = draft.trim()
  const typed = term.length >= minLength

  const groups = useMemo(() => (typed && status === 'ready' && suggest
    ? (suggest(term) || []).map((group) => ({ ...group, items: (group.items || []).slice(0, groupMax) })).filter((group) => group.items.length)
    : []), [typed, status, suggest, term, groupMax])
  const total = useMemo(() => (typed && count ? count(term) : null), [typed, count, term])

  const submit = (value) => {
    const wanted = String(value ?? '').trim()
    // an empty field on a search that was applied takes it away
    if (!wanted && !String(initialValue || '').trim()) return
    if (wanted) recentsApi.add(wanted)
    // the keyboard goes down with the screen: nothing keeps the focus in a field
    if (!keepFocus) document.activeElement?.blur?.()
    onSubmit?.(wanted)
    onClose?.()
  }

  const choose = (item) => {
    if (item.onSelect) {
      if (item.term) recentsApi.add(item.term)
      item.onSelect()
      onClose?.()
      return
    }
    submit(item.term ?? item.label)
  }

  return { draft, setDraft, term, typed, groups, total, recents, recentsApi, submit, choose }
}
