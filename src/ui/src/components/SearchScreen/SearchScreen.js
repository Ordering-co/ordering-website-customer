import React, { useDeferredValue, useMemo, useRef } from 'react'
import { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Dialog, DialogContent, DialogTitle } from '~ui/src/design-system/components/Dialog'
import { Input } from '~ui/src/design-system/components/Input'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Icon } from '~ui/src/design-system/components/Icon'
import { withValue } from '~ui/src/components/BusinessListingSearch/searchModel'
import { Bar, Body, CartBar, Chips, FieldBox, GroupHead, Hint, Item, List, Row, RowSlot, Screen, State, Top } from './styles'
import { SearchRow } from './SearchRow'
import { ProductResults } from './ProductResults'
import { screenLayout, searchLayout } from './searchLayout'
import { LIST_MAX, useSearchSession } from './useSearchSession'

/**
 * The search of the site on a screen of its own (implementation notes; it replaces the cramped inline fields of implementation notes),
 * in the layout `variant` (the theme's choice, `components.search_bar.base.layout`, searchLayout.js: SearchField passes it,
 * and a screen opened without one reads it itself, the dropdown being the simple list there).
 * `grouped` (option B, the default): the field on top with one clear inside it and «Cancel»; empty, the recent
 * searches of this `scope` (only in this browser) and the `popular` terms; typing, the `suggest(term)` groups
 * (`[{ title, items }]`, an item `{ key, label, sub, image, icon, term, onSelect }`, at most GROUP_MAX each); at the
 * bottom, over the keyboard, «See results (n)» with `count(term)` (a number, else «Search "term"»).
 * `list` (option A): an arrow on the left closes it, and under the field one list: the row «Search "term"» first (the
 * main action, as Enter) and up to LIST_MAX suggestions without group titles, each with an arrow that copies it into
 * the field; no results button. Recents, popular, states and accessibility are the same in both.
 * Enter submits: `onSubmit(term)`, the term goes to the recents and the screen closes (so the keyboard goes down).
 * Choosing a row submits its `term` (its label without one), or runs its `onSelect` (open a store) and closes.
 * `status` 'loading' | 'error' is the caller's suggestions (`onRetry` asks again); the search can always be submitted,
 * and an empty field submitted on an applied search (`initialValue`) removes it (`onSubmit('')`). Esc, «Cancel» and the
 * back arrow close it with the search as it was.
 */
export const SearchScreen = ({
  open = true,
  onClose,
  onSubmit,
  initialValue = '',
  placeholder,
  title,
  scope,
  suggest,
  count,
  popular = [],
  status = 'ready',
  onRetry,
  finalFocus,
  minLength = 1,
  variant,
  results,
  dataDocSection = 'search-screen'
}) => {
  const [, t] = useLanguage()
  const field = useRef(null)
  // without a `variant` (a trigger that is not a SearchField) the theme's choice, as a screen
  const theme = useTheme()
  const list = (variant ?? screenLayout(searchLayout(theme))) === 'list'
  const { draft, setDraft, term, typed, groups, total, recents, recentsApi, submit, choose } = useSearchSession({ initialValue, scope, suggest, count, status, minLength, onSubmit, onClose })
  const rows = list ? groups.flatMap((group) => group.items).slice(0, LIST_MAX) : []
  // `results` (a store's products): every product that matches is shown inside the screen, filtered with each letter from
  // the menu in memory; the screen stays open when a product is opened or added, and Enter only keeps the term
  const shown = useDeferredValue(term)
  const found = useMemo(() => (results && shown ? results.find(shown) : null), [results, shown])
  const remember = () => { if (term) recentsApi.add(term) }
  const inside = results && {
    ...results,
    onOpen: (product) => { remember(); results.onOpen(product) },
    onAdd: (product) => { remember(); results.onAdd(product) }
  }
  // a recent search or a popular term goes to the field (and its results), or is submitted by the screens that apply it
  const apply = (value) => (results ? fill(value) : submit(value))

  // the arrow of a row copies its text into the field, to go on typing from it
  const fill = (value) => {
    setDraft(value)
    field.current?.focus()
  }

  const clear = () => {
    setDraft('')
    field.current?.focus()
  }

  const fillButton = (value) => (
    <Button
      type='button'
      shape='icon'
      size='xs'
      appearance='ghost'
      color='neutral'
      aria-label={withValue(t('SEARCH_SCREEN_USE_TERM', 'Use “_term_” in the field'), 'term', value)}
      onClick={() => fill(value)}
    >
      <Icon name='arrowUpLeft' aria-hidden='true' />
    </Button>
  )

  const row = (item, index) => {
    const value = item.term ?? item.label
    return (
      <Item key={item.key ?? `${index}-${item.label}`}>
        <RowSlot><Button type='button' appearance='ghost' color='neutral' fullWidth align='start' layout='multiline' focusInset onClick={() => choose(item)} data-doc-control='search-screen-suggestion'>
          <SearchRow image={item.image} imageDark={item.imageDark} storeLogo={item.storeLogo} icon={item.icon} label={item.label} sub={item.sub} term={term} />
        </Button></RowSlot>
        {!item.onSelect && fillButton(value)}
      </Item>
    )
  }

  // `list`: the main action is the first row, as Enter does
  const searchRow = (
    <List>
      <Item>
        <RowSlot><Button type='button' appearance='ghost' color='primary' fullWidth align='start' layout='multiline' focusInset onClick={() => submit(draft)} data-doc-control='search-screen-submit'>
          <Row><span className='lead' aria-hidden='true'><Icon name='search' /></span>
          <span className='text'><strong>{withValue(t('SEARCH_SCREEN_SEARCH_FOR', 'Search “_term_”'), 'term', term)}</strong></span>
        </Row></Button></RowSlot>
      </Item>
    </List>
  )

  const idle = () => (
    <>
      {recents.length > 0
        ? (
          <section aria-label={t('SEARCH_SCREEN_RECENT', 'Recent searches')}>
            <GroupHead>
              <h3>{t('SEARCH_SCREEN_RECENT', 'Recent searches')}</h3>
              <Button type='button' appearance='link' linkVariant='muted' size='sm' onClick={recentsApi.clear}>
                {t('CLEAR', 'Clear')}
              </Button>
            </GroupHead>
            <List>
              {recents.map((recent) => (
                <Item key={recent}>
                  <RowSlot><Button type='button' appearance='ghost' color='neutral' fullWidth align='start' layout='multiline' focusInset onClick={() => apply(recent)} data-doc-control='search-screen-recent'>
                    <SearchRow icon='clockHistory' label={recent} mark={false} />
                  </Button></RowSlot>
                  {fillButton(recent)}
                </Item>
              ))}
            </List>
          </section>
          )
        : <Hint>{t('SEARCH_SCREEN_RECENT_EMPTY', 'Your recent searches will show here.')}</Hint>}
      {popular.length > 0 && (
        <section aria-label={t('SEARCH_SCREEN_POPULAR', 'Popular')}>
          <GroupHead><h3>{t('SEARCH_SCREEN_POPULAR', 'Popular')}</h3></GroupHead>
          <Chips>
            {popular.map((value) => (
              <Chip key={value} type='button' variant='content' onClick={() => apply(value)}>{value}</Chip>
            ))}
          </Chips>
        </section>
      )}
    </>
  )

  const content = () => {
    if (!term) return idle()
    if (results) {
      if (!found) return null
      if (!found.count) {
        return (
          <State>
            <h2>{withValue(t('SEARCH_SCREEN_NO_MATCH', 'Nothing matches “_term_”'), 'term', shown)}</h2>
            <p>{t('SEARCH_SCREEN_NO_MATCH_TEXT', 'Check the spelling or try another word.')}</p>
            <div className='actions'>
              <Button type='button' color='primary' onClick={clear}>{t('SEARCH_SCREEN_TRY_ANOTHER', 'Clear and type another')}</Button>
            </div>
          </State>
        )
      }
      return <ProductResults found={found} term={shown} results={inside} variant={list ? 'list' : 'grouped'} />
    }
    if (status === 'loading') {
      return (
        <div aria-busy='true'>
          <Skeleton height='2.75em' count={4} style={{ marginBottom: '0.5em' }} />
        </div>
      )
    }
    if (status === 'error') {
      return (
        <State role='alert'>
          <h2>{t('SEARCH_SCREEN_ERROR', 'We couldn’t load the suggestions')}</h2>
          <p>{t('SEARCH_SCREEN_ERROR_TEXT', 'You can still search: your text stays.')}</p>
          <div className='actions'>
            {onRetry && <Button type='button' color='primary' onClick={onRetry}>{t('RETRY', 'Retry')}</Button>}
            {!list && <Button type='button' appearance='outline' color='neutral' onClick={() => submit(term)}>{t('SEARCH_SCREEN_SEARCH_ANYWAY', 'Search anyway')}</Button>}
          </div>
        </State>
      )
    }
    if (!typed) return <Hint>{t('SEARCH_SCREEN_KEEP_TYPING', 'Keep typing to see suggestions.')}</Hint>
    if (!groups.length && (total === 0 || !count)) {
      if (!suggest) return null
      return (
        <State>
          <h2>{withValue(t('SEARCH_SCREEN_NO_MATCH', 'Nothing matches “_term_”'), 'term', term)}</h2>
          <p>{t('SEARCH_SCREEN_NO_MATCH_TEXT', 'Check the spelling or try another word.')}</p>
          <div className='actions'>
            <Button type='button' color='primary' onClick={clear}>{t('SEARCH_SCREEN_TRY_ANOTHER', 'Clear and type another')}</Button>
          </div>
        </State>
      )
    }
    if (list) return <List>{rows.map(row)}</List>
    return groups.map((group, index) => (
      <section key={group.title ?? index} aria-label={group.title}>
        {group.title && <GroupHead><h3>{group.title}</h3></GroupHead>}
        <List>{group.items.map(row)}</List>
      </section>
    ))
  }

  const action = total > 0
    ? withValue(t('SEARCH_SCREEN_SEE_RESULTS', 'See results (_count_)'), 'count', total)
    : withValue(t('SEARCH_SCREEN_SEARCH_FOR', 'Search “_term_”'), 'term', term)

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose?.() }}>
      <DialogContent fullscreen showCloseButton={false} initialFocus={field} finalFocus={finalFocus}>
        <DialogTitle visuallyHidden>{title || placeholder || t('SEARCH', 'Search')}</DialogTitle>
        <Screen
          role='search'
          data-doc-section={dataDocSection}
          data-doc-variant={list ? 'list' : 'grouped'}
          data-doc-state={!term ? 'idle' : results ? (found?.count ? 'results' : 'none') : status !== 'ready' ? status : groups.length ? 'suggestions' : 'none'}
          onSubmit={(event) => {
            event.preventDefault()
            if (results) {
              // the results are already here: Enter keeps the term and lowers the keyboard
              remember()
              field.current?.blur()
              return
            }
            submit(draft)
          }}
        >
          <Top>
            <div>
              {list && (
                <Button type='button' shape='icon' appearance='ghost' color='neutral' style={{ flexShrink: 0 }} aria-label={t('BACK', 'Back')} onClick={onClose} data-doc-control='search-screen-cancel'>
                  <Icon name='arrowLeft' aria-hidden='true' />
                </Button>
              )}
              <FieldBox>
                <Input
                  ref={field}
                  component='search_bar'
                  type='text'
                  role='searchbox'
                  name='search'
                  aria-label={placeholder || t('SEARCH', 'Search')}
                  placeholder={placeholder}
                  enterKeyHint='search'
                  autoComplete='off'
                  autoCapitalize='off'
                  spellCheck={false}
                  maxLength={500}
                  value={draft}
                  onChange={(event) => setDraft(event.currentTarget.value)}
                  suffix={<Icon name='search' />}
                  clear={draft ? { label: t('CLEAR', 'Clear'), onClick: clear, icon: <Icon name='close' /> } : undefined}
                  data-doc-control='search-screen-term'
                />
              </FieldBox>
              {!list && (
                <Button type='button' appearance='link' linkVariant='muted' style={{ flexShrink: 0 }} onClick={onClose} data-doc-control='search-screen-cancel'>
                  {t('CANCEL', 'Cancel')}
                </Button>
              )}
            </div>
          </Top>
          <Body><div>{list && !!term && !results && searchRow}{content()}</div></Body>
          {!list && !!term && !results && (
            <Bar>
              <div>
                <Button type='submit' color='primary' fullWidth data-doc-control='search-screen-submit'>
                  <Icon name='search' aria-hidden='true' />
                  <span>{action}</span>
                </Button>
              </div>
            </Bar>
          )}
          {results?.cart && (
            <CartBar data-doc-section='search-screen-cart'>
              <div>
                <Button type='button' color='primary' fullWidth onClick={results.cart.onOpen} disabled={!results.cart.onOpen} data-doc-control='search-screen-cart-open'>
                  <span className='label'>
                    <span>{t('VIEW_CART', 'View cart')} · {results.cart.count}</span>
                    {results.cart.total && <span>{results.cart.total}</span>}
                  </span>
                </Button>
              </div>
            </CartBar>
          )}
        </Screen>
      </DialogContent>
    </Dialog>
  )
}
