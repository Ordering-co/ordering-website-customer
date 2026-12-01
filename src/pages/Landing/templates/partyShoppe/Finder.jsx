import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Dot } from '~ui/src/design-system/components/Dot'
import { Input } from '~ui/src/design-system/components/Input'
import { goTo } from '../../chrome/navigate'
import { useStoreSelector } from '../../sections/FranchiseHome/storeEntry'
import { fill } from '../../sections/FranchiseHome/text'
import { useStatusLine } from '../../sections/Locations'
import { useFranchiseStores } from '../../useFranchiseStores'
import { ELSEWHERE } from '../../../Locations/counties'
import { LOCATIONS_PATH, locationPath } from '../../../Locations/locationsRoutes'
import { ReadError, Skeleton } from '../editorial/Frame'
import { matchStores } from '../editorial/Find'
import { Section } from './Frame'
import { AllLink, Band, Counties, County, Empty, FinderGrid, Search, Wrap } from './styles'
import { groupsOf, shopLine } from './text'
import { useOrderStore } from './useOrderStore'

/**
 * `locations`, "N shops. One is yours.": the franchise's stores grouped by county (the Locations page's `areasOf`, so a franchise
 * whose stores no county tells has one list), each with whether it is open now and the shop the order starts at marked. No map: it
 * would cost a request per visit, and `/locations` has it ("See all locations"). A search narrows the list by the name or the
 * address and opens the counties that have a match; with no match (a ZIP the addresses lack) "Find" takes the text to the store
 * selector, which places it. A shop's name leads to its page. A franchise with no stores paints
 * nothing; loading is a bar of the same band; a failed read of the stores, the message with a retry.
 */
export const PartyFinder = () => {
  const [, t] = useLanguage()
  const history = useHistory()
  const selector = useStoreSelector()
  const statusOf = useStatusLine()
  const { data: stores, loading, error, retry } = useFranchiseStores()
  const mine = useOrderStore().store
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  // set once the visitor opens or closes a county or picks a shop: from then on the page no longer opens counties by itself
  const touched = useRef(false)
  const inputId = useId()

  const groups = useMemo(() => groupsOf(stores), [stores])
  const found = matchStores(stores, query)
  const shownIds = new Set(found.map((store) => store.id))
  const openIds = new Set((stores || []).filter((store) => statusOf(store)?.open).map((store) => store.id))
  // the counties open as the visitor asked; a search opens those with a match, and the one that holds the shop the order starts at opens first
  const [expanded, setExpanded] = useState(() => new Set())
  const matchedKey = query.trim() ? groups.filter(({ stores: list }) => list.some((store) => shownIds.has(store.id))).map(({ key }) => key).join('|') : ''
  useEffect(() => {
    if (matchedKey) setExpanded(new Set(matchedKey.split('|')))
  }, [matchedKey])
  useEffect(() => {
    const first = groups.find(({ stores: list }) => list.some((store) => store.id === mine?.id))
    if (first && !touched.current) {
      setExpanded((current) => new Set([...current, first.key]))
    }
  }, [groups, mine?.id])

  if (!stores) {
    if (loading) return <Skeleton name='locations' tone='ink' ratio='3 / 1' />
    if (!error) return null
    return <Band id='landing-locations' data-landing-section='locations' $tone='ink'><Wrap><ReadError retry={retry} /></Wrap></Band>
  }
  if (!stores.length) return null

  const select = (id) => {
    touched.current = true
    setSelectedId(id)
    const group = groups.find(({ stores: list }) => list.some((store) => store.id === id))
    if (group) setExpanded((current) => new Set([...current, group.key]))
  }
  const submit = (event) => {
    event.preventDefault()
    const text = query.trim()
    if (text && found.length) select(found[0].id)
    else selector.open({ address: text })
  }
  const label = t('LANDING_PARTY_FIND_LABEL', 'City or ZIP')
  const areaName = (key) => {
    if (key === ELSEWHERE) return t('LOCATIONS_AREA_ELSEWHERE', 'Elsewhere')
    if (key === 'all') return t('LANDING_PARTY_ALL_SHOPS', 'All shops')
    return fill(t('LOCATIONS_COUNTY_NAME', '_county_ County'), { county: key })
  }

  return (
    <Section
      name='locations'
      tone='ink'
      title={fill(t('LANDING_PARTY_FINDER_TITLE', '_count_ shops. One is yours.'), { count: stores.length })}
      lede={t('LANDING_PARTY_FINDER_LEDE', 'Find the closest one and start your order.')}
      action={<AllLink href={LOCATIONS_PATH} onClick={goTo(history, LOCATIONS_PATH)}>{t('LANDING_SEE_ALL_LOCATIONS', 'See all locations')}</AllLink>}
    >
      <FinderGrid data-party-finder=''>
        <Search role='search' onSubmit={submit} noValidate>
          <Input
            id={inputId}
            type='search'
            autoComplete='off'
            enterKeyHint='search'
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={label}
            placeholder={label}
          />
          <Button type='submit' size='lg'>{t('LANDING_FINDER_FIND', 'Find')}</Button>
        </Search>
        {query.trim() && !found.length && <Empty role='status'>{t('LANDING_EDITORIAL_NO_STORES', 'No store matches that search. Try a city name.')}</Empty>}
        <Counties>
          {groups.map(({ key, stores: list }) => {
            const shown = list.filter((store) => shownIds.has(store.id))
            if (!shown.length) return null
            const openCount = shown.filter((store) => openIds.has(store.id)).length
            return (
              <County
                key={key}
                open={expanded.has(key)}
                onToggle={(event) => {
                  const isOpen = event.currentTarget.open
                  setExpanded((current) => {
                    if (current.has(key) === isOpen) return current
                    touched.current = true
                    const next = new Set(current)
                    if (isOpen) next.add(key)
                    else next.delete(key)
                    return next
                  })
                }}
                data-area={key}
              >
                <summary>
                  <b>{areaName(key)}</b>
                  <span data-open={openCount > 0 ? 'yes' : 'none'}>{fill(shown.length === 1 ? t('LANDING_PARTY_SHOP_OPEN', '_count_ shop · _open_ open') : t('LANDING_PARTY_SHOPS_OPEN', '_count_ shops · _open_ open'), { count: shown.length, open: openCount })}</span>
                </summary>
                <ul>
                  {shown.map((store) => {
                    const status = statusOf(store)
                    const path = store.slug ? locationPath(store.slug) : null
                    return (
                      <li key={store.id} aria-current={store.id === selectedId ? 'true' : undefined} data-store-id={store.id}>
                        <span>
                          {path ? <a href={path} onClick={goTo(history, path)}>{shopLine(store)}</a> : shopLine(store)}
                          {store.id === mine?.id && <small>{t('LANDING_PARTY_YOUR_SHOP', 'Your shop')}</small>}
                        </span>
                        {status && <em><Dot color={status.open ? 'warning' : 'muted'} />{status.text}</em>}
                      </li>
                    )
                  })}
                </ul>
              </County>
            )
          })}
        </Counties>
      </FinderGrid>
    </Section>
  )
}
