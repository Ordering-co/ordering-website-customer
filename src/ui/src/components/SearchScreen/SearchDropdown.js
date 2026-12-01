import React, { useEffect, useId, useRef, useState } from 'react'
import Skeleton from 'react-loading-skeleton'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Input } from '~ui/src/design-system/components/Input'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Button } from '~ui/src/design-system/components/Button'
import { Popover, PopoverContent } from '~ui/src/design-system/components/Popover'
import { withValue } from '~ui/src/components/BusinessListingSearch/searchModel'
import { GroupHead, Option, Panel, State, TriggerBox } from './styles'
import { SearchRow } from './SearchRow'
import { useSearchSession } from './useSearchSession'

// The sections of the listbox and, in order, the options the arrows walk: the recent searches and the popular terms
// while the field is empty; the `suggest` groups while typing
// the wait after the last key before the page's list follows the term (the list is filtered in memory: no request)
const LIVE_DELAY = 120

const buildSections = ({ term, typed, status, groups, recents, popular, clearLabel, searchLabel, suggests, titles, run }) => {
  if (!term) {
    return [
      recents.length && { key: 'recent', title: titles.recent, options: [...recents.map((value) => ({ label: value, icon: 'clockHistory', mark: false, run: () => run.search(value) })), { label: clearLabel, kind: 'clear', run: run.clear }] },
      popular.length && { key: 'popular', title: titles.popular, options: popular.map((value) => ({ label: value, icon: 'tag', mark: false, run: () => run.search(value) })) }
    ].filter(Boolean)
  }
  if (!typed) return []
  // nothing to suggest (loading, failed, no match): the typed text can still be searched, as the screens offer
  if (status !== 'ready' || !groups.length) return suggests ? [{ key: 'search', options: [{ label: searchLabel, icon: 'search', mark: false, run: () => run.search(term) }] }] : []
  return groups.map((group, index) => ({ key: group.title ?? index, title: group.title, options: group.items.map((item) => ({ ...item, run: () => run.choose(item) })) }))
}

/**
 * The dropdown layout of the search field (computers only; implementation notes): the field stays where it is on the page and
 * the suggestions open in a listbox under it (the combobox pattern: `aria-expanded`, `aria-activedescendant`, arrows
 * walk the rows, Enter applies the row (or the typed term) and closes the menu, Escape closes it, one X clears).
 * The same props as SearchField and the same suggestions, recents and apply as SearchScreen (useSearchSession): empty,
 * the recent searches of the `scope` and the `popular` terms; typing, the `suggest(term)` groups. The search is applied
 * on Enter or a row, as in the screens, not on every key. The focus never leaves the field: pressing a row does not
 * take it, and a blur (Tab, a click outside) closes the menu, so nothing stays over the page.
 */
export const SearchDropdown = ({ search = '', onSearch, placeholder, label, dataDocControl = 'search-field', onOpenChange, scope, suggest, popular = [], status = 'ready', onRetry, minLength = 1, results }) => {
  const [, t] = useLanguage()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const field = useRef(null)
  const box = useRef(null)
  const listId = useId()

  const toggle = (next) => {
    setActive(-1)
    if (next === open) return
    setOpen(next)
    onOpenChange?.(next)
  }
  // a store's products (`results.live`): the page's list is filtered while the term is typed, and the menu stays short (six
  // rows) to jump to a product
  const live = !!results?.live
  const { draft, setDraft, term, typed, groups, recents, recentsApi, submit, choose } = useSearchSession({
    initialValue: search, scope, suggest, status, minLength, onSubmit: onSearch, onClose: () => toggle(false), keepFocus: true, groupMax: results ? 6 : undefined
  })
  // what this field applied itself: the `search` that comes back is not a search applied elsewhere
  const sent = useRef(search || '')
  const timer = useRef(null)
  const applyLive = (value) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => { sent.current = value; onSearch?.(value) }, LIVE_DELAY)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  // a search applied elsewhere (the type chosen, the search cleared by the page) is what the field shows
  useEffect(() => { if ((search || '') !== sent.current) { sent.current = search || ''; setDraft(search || '') } }, [search, setDraft])

  const titles = { recent: t('SEARCH_SCREEN_RECENT', 'Recent searches'), popular: t('SEARCH_SCREEN_POPULAR', 'Popular') }
  const sections = buildSections({ term, typed, status, groups, recents, popular, clearLabel: t('CLEAR', 'Clear'), searchLabel: withValue(t('SEARCH_SCREEN_SEARCH_FOR', 'Search “_term_”'), 'term', term), suggests: !!suggest, titles, run: { search: submit, choose, clear: recentsApi.clear } })
  // the arrows' index of each option
  let count = 0
  const numbered = sections.map((section) => ({ ...section, options: section.options.map((option) => ({ ...option, index: count++, id: `${listId}-${count}` })) }))
  const options = numbered.flatMap((section) => section.options)
  const stateShown = !!term && typed && (status !== 'ready' || (!groups.length && !!suggest))
  const shown = open && (options.length > 0 || stateShown)
  const name = label || placeholder || t('SEARCH', 'Search')

  const move = (step) => {
    if (!open) return toggle(true)
    if (options.length) setActive((current) => (step > 0 ? (current + 1) % options.length : current <= 0 ? options.length - 1 : current - 1))
  }
  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      move(event.key === 'ArrowDown' ? 1 : -1)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (shown && options[active]) options[active].run()
      else {
        clearTimeout(timer.current)
        sent.current = draft.trim()
        submit(draft)
        toggle(false)
      }
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      toggle(false)
    }
  }

  const clear = () => {
    setDraft('')
    clearTimeout(timer.current)
    sent.current = ''
    if (search || live) onSearch?.('')
    field.current?.focus()
    toggle(true)
  }

  const option = (item) => (
    <Option
      key={item.id}
      id={item.id}
      role='option'
      aria-selected={item.index === active}
      data-kind={item.kind}
      data-doc-control='search-screen-suggestion'
      onMouseMove={() => active !== item.index && setActive(item.index)}
      onClick={item.run}
    >
      {item.kind === 'clear' ? item.label : <SearchRow image={item.image} imageDark={item.imageDark} storeLogo={item.storeLogo} icon={item.icon} label={item.label} sub={item.sub} term={term} mark={item.mark !== false} />}
    </Option>
  )

  const state = () => {
    if (status === 'loading') return <div aria-busy='true'><Skeleton height='2.75em' count={3} style={{ marginBottom: '0.5em' }} /></div>
    if (status === 'error') {
      return (
        <State role='alert'>
          <h2>{t('SEARCH_SCREEN_ERROR', 'We couldn’t load the suggestions')}</h2>
          <p>{t('SEARCH_SCREEN_ERROR_TEXT', 'You can still search: your text stays.')}</p>
          {onRetry && <div className='actions'><Button type='button' color='primary' onClick={onRetry}>{t('RETRY', 'Retry')}</Button></div>}
        </State>
      )
    }
    return <State role='status'><h2>{withValue(t('SEARCH_SCREEN_NO_MATCH', 'Nothing matches “_term_”'), 'term', term)}</h2></State>
  }

  return (
    <TriggerBox ref={box} data-doc-control={dataDocControl} data-doc-variant='dropdown'>
      <Input
        ref={field}
        component='search_bar'
        type='text'
        role='combobox'
        name='search'
        aria-label={name}
        aria-expanded={shown}
        aria-autocomplete='list'
        aria-controls={shown && options.length ? listId : undefined}
        aria-activedescendant={shown && active >= 0 ? options[active]?.id : undefined}
        placeholder={placeholder}
        enterKeyHint='search'
        autoComplete='off'
        autoCapitalize='off'
        spellCheck={false}
        maxLength={500}
        value={draft}
        onChange={(event) => {
          setDraft(event.currentTarget.value)
          if (live) applyLive(event.currentTarget.value.trim())
          toggle(true)
        }}
        onFocus={() => toggle(true)}
        onClick={() => !open && toggle(true)}
        onBlur={() => toggle(false)}
        onKeyDown={onKeyDown}
        suffix={<Icon name='search' />}
        clear={draft ? { label: t('CLEAR', 'Clear'), onClick: clear, icon: <Icon name='close' /> } : undefined}
      />
      <Popover open={shown}>
        <PopoverContent
          anchor={box}
          align='start'
          width='anchor'
          // as wide as the field, also when the field is wider than the menu's own maximum
          style={{ maxWidth: 'none' }}
          // under the field whatever the room: a menu taller than what is left shrinks and scrolls (the popup's max height is
          // the room), it does not flip over the field or jump to its side, which is where Base UI's default would put it
          collisionAvoidance={{ side: 'none', align: 'shift', fallbackAxisSide: 'none' }}
          role='presentation'
          layer={box.current?.closest('[role="dialog"]') ? 'modal' : 'page'}
          initialFocus={false}
          finalFocus={false}
          // a press on the panel must not take the focus from the field: that would close it before the row's click
          onMouseDown={(event) => event.preventDefault()}
        >
          <Panel data-doc-section='search-dropdown'>
            {options.length > 0 && (
              <div role='listbox' id={listId} aria-label={t('SEARCH_SCREEN_SUGGESTIONS', 'Suggestions')}>
                {numbered.map((section) => (
                  <div role='group' aria-label={section.title} key={section.key}>
                    {section.title && <GroupHead aria-hidden='true'><h3>{section.title}</h3></GroupHead>}
                    {section.options.map(option)}
                  </div>
                ))}
              </div>
            )}
            {stateShown && state()}
          </Panel>
        </PopoverContent>
      </Popover>
    </TriggerBox>
  )
}
