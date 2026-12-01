import React, { useId } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { kindCount, DISHES, ORDERS, SECTION_ORDER, STORES } from '../favoritesModel'
import { KindList, kindLabel } from '../FavoriteLists'
import { Count, Section, SectionHead } from '../favoritesStyles'
import { Anchors, Body, Index } from './sectionsStyles'

// The widest a phone's page is: from here the sections have an index beside them
const WIDE = 900

// How many each section shows before "See all N" (a phone shows fewer)
const LIMITS = { wide: { [STORES]: 8, [DISHES]: 10 }, narrow: { [STORES]: 4, [DISHES]: 4 } }

const sectionLabel = (t, kind) => (kind === ORDERS ? t('FAVORITES_ORDERS_TO_REPEAT', 'Orders to repeat') : kindLabel(t, kind))

/**
 * Favorites in one page (`sections`): a section for each kind, each with its number: the orders to repeat first (it is what
 * is repeated most), the stores (open ones first), the professionals of an appointments site and the dishes. A kind with
 * nothing saved has no section. With more than one, a wide screen has an index of them beside the page and a phone a row of
 * links over it (the page's `tabs` section of `pages.favorites` shows or hides it). Each list shows its first favorites and
 * "See all N" opens the rest where it is.
 */
export const SectionsFavorites = ({ data, kinds, removed, actions, hasLocation, showTabs }) => {
  const [, t] = useLanguage()
  const { width } = useWindowSize()
  const base = useId()
  const wide = width >= WIDE
  const present = SECTION_ORDER.filter((kind) => kinds.includes(kind) && data[kind]?.items.length > 0)
  const idOf = (kind) => `${base}-${kind}`
  // a section that has nothing left (the customer took off its last favorite) stays, with Undo, but is not in the index
  const indexed = present.filter((kind) => kindCount(data[kind], removed) > 0)

  const go = (kind) => (event) => {
    event.preventDefault()
    const section = document.getElementById(idOf(kind))
    section?.scrollIntoView({ block: 'start' })
    section?.querySelector('h2')?.focus({ preventScroll: true })
  }
  const links = indexed.map((kind) => (
    <li key={kind}>
      <a href={`#${idOf(kind)}`} onClick={go(kind)}>
        <span>{kind === ORDERS ? t('ORDERS', 'Orders') : kindLabel(t, kind)}</span>
        <Count>{kindCount(data[kind], removed)}</Count>
      </a>
    </li>
  ))
  const showIndex = showTabs && indexed.length > 1

  if (present.length === 0) return null
  return (
    <Body $wide={wide && showIndex}>
      {showIndex && wide && <Index aria-label={t('FAVORITES_INDEX_LABEL', 'On this page')}><ul>{links}</ul></Index>}
      <div>
        {showIndex && !wide && <Anchors aria-label={t('FAVORITES_SECTIONS_LABEL', 'Go to a section')}><ul>{links}</ul></Anchors>}
        {present.map((kind) => (
          <Section key={kind} id={idOf(kind)} aria-labelledby={`${idOf(kind)}-title`} data-doc-section='favorites-list' data-doc-kind={kind} data-doc-state='results'>
            <SectionHead>
              <h2 id={`${idOf(kind)}-title`} tabIndex={-1}>{sectionLabel(t, kind)}</h2>
              <Count>{kindCount(data[kind], removed)}</Count>
            </SectionHead>
            <KindList kind={kind} data={data[kind]} removed={removed} actions={actions} hasLocation={hasLocation} limit={(wide ? LIMITS.wide : LIMITS.narrow)[kind]} />
          </Section>
        ))}
      </div>
    </Body>
  )
}

export default SectionsFavorites
