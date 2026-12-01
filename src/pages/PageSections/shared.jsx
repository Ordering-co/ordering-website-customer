import React, { useMemo } from 'react'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { siteSetting, singleStoreSlug } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { useLoadDeadline } from '~ui/src/hooks/useLoadDeadline'
import { Notice } from '../CustomPage/styles'
import { SectionHead, SectionInner, SectionRoot, SectionTitle, SkeletonBlock, SkeletonGrid } from '../Landing/sections/shared/styles'
import { franchiseOf, resolveMainStore, useFranchiseStores } from '../Landing/useFranchiseStores'
import { useStoreLanding } from '../Landing/useStoreLanding'

// What the live sections (store_finder, store_card, catering_menu, call_store, brand_numbers) share. They read ONLY through the
// home's cached hooks (useFranchiseStores, useStoreLanding): the Worker seeds those with `seedLanding`, so a server render paints
// the data and no section fetches on its own.

/**
 * How a live section's reads are going, with the way out of each: `loading` while any loads, `error` when one failed or the
 * load outlasted the deadline (nothing loads forever), else `ready`. `retry` asks again the reads that failed or hang.
 * @param {{ loading: boolean, error: any, retry?: Function }[]} reads
 */
export const useLiveStatus = (reads, label) => {
  const loading = reads.some((read) => read.loading)
  const { timedOut, restart } = useLoadDeadline(loading, { label })
  const failed = reads.some((read) => read.error)
  const retry = () => {
    restart()
    reads.filter((read) => read.error || read.loading).forEach((read) => read.retry?.())
  }
  return { status: failed || timedOut ? 'error' : loading ? 'loading' : 'ready', retry }
}

const rootProps = (section) => ({ id: `page-section-${section.id}`, 'data-page-section': section.type })

/** The band of a live section: the home's band and column, with the section's title (h2) when it has one. */
export const LiveBand = ({ section, title, tone, children }) => {
  const titleId = title ? `page-section-${section.id}-title` : undefined
  return (
    <SectionRoot {...rootProps(section)} aria-labelledby={titleId} $tone={tone}>
      <SectionInner>
        {title && <SectionHead><SectionTitle id={titleId}>{title}</SectionTitle></SectionHead>}
        {children}
      </SectionInner>
    </SectionRoot>
  )
}

/** What a live section paints while it loads (blocks of its final size) and when a read failed (the error with "Retry"). */
export const LiveState = ({ section, status, retry, blocks = 3 }) => {
  const [, t] = useLanguage()
  if (status === 'loading') {
    return (
      <SectionRoot {...rootProps(section)} aria-busy='true'>
        <SectionInner aria-hidden='true'>
          <SkeletonBlock $width='40%' />
          <SkeletonGrid>{Array.from({ length: blocks }, (_, index) => <SkeletonBlock key={index} $ratio='3 / 2' />)}</SkeletonGrid>
        </SectionInner>
      </SectionRoot>
    )
  }
  return (
    <SectionRoot {...rootProps(section)}>
      <SectionInner>
        <Notice role='alert'>
          <p>{t('PAGE_SECTION_LOAD_ERROR', 'We could not load this section.')}</p>
          <Button onClick={retry}>{t('RETRY', 'Retry')}</Button>
        </Notice>
      </SectionInner>
    </SectionRoot>
  )
}

const plain = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '')

/** `text.items` as a list of `{ <key>: plain trimmed text }` for each of `keys`; [] when the section has none. */
export const itemsOf = (section, keys) => (Array.isArray(section?.text?.items) ? section.text.items : [])
  .map((item) => Object.fromEntries(keys.map((key) => [key, plain(item?.[key])])))

/** `text.<key>` of a section as plain trimmed text. */
export const textOf = (section, key) => plain(section?.text?.[key])

/**
 * The franchise's stores narrowed to `ids` (a non-empty list of ids; anything else is every store), with the read's state. A
 * One store site has no franchise: its list is its one store (`single` is its slug, the key the home reads it by) and `ids` do not narrow it.
 */
export const useLiveStores = (ids) => {
  const theme = useTheme()
  const franchise = useFranchiseStores()
  const single = franchiseOf(theme) ? null : singleStoreSlug(theme, settings)
  const own = useStoreLanding(single, ['business']).business
  const stores = single ? { ...own, data: own.data ? [own.data] : null } : franchise
  const key = Array.isArray(ids) && ids.length && !single ? ids.join(',') : ''
  const list = useMemo(() => {
    const all = stores.data || []
    return key ? all.filter((store) => ids.some((id) => String(id) === String(store.id))) : all
  }, [stores.data, key])
  return { ...stores, list, single }
}

/** The franchise's main store (the site's `main_store`, else the first), as the object; null without stores. */
export const useMainStoreObject = (stores) => resolveMainStore(siteSetting(useTheme(), 'main_store'), stores.data)
