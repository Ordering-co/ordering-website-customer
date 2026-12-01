import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { prefersReducedMotion, themeMotionEnabled } from '~/utils/themeMotion'
import { CMS_LOADING, CMS_MISSING, cmsViewState, useCmsPage } from '../useCmsPage'
import { useFooterPages } from '../useFooterPages'
import { Meta, Prose, SkeletonLines, SrOnly, Title } from '../cmsPageStyles'
import {
  Crumbs, Doc, End, Head, Main, MissingList, OtherPages, Side, SkeletonHead, TocList, TocPanel, TocPhone, TocSide, TopDock
} from './documentStyles'

// From this width the index sits beside the text; under it, it folds under the title
const WIDE = 900
// An index is worth it from this many sections; with fewer, the page is the reading one with a breadcrumb and a way out
const MIN_SECTIONS = 3

const pagePath = (slug) => `/pages/${encodeURIComponent(slug)}`

// `trail` is the links before the page, `current` the page itself (the last crumb: no link, no chevron after it)
const Breadcrumb = ({ trail, current }) => {
  const [, t] = useLanguage()
  return (
    <Crumbs aria-label={t('CMS_PAGE_BREADCRUMB', 'Breadcrumb')}>
      <ol>
        {trail.map(([to, label]) => (
          <li key={to}><Link to={to}>{label}</Link><Icon name='chevronRight' aria-hidden='true' /></li>
        ))}
        <li><span aria-current='page'>{current}</span></li>
      </ol>
    </Crumbs>
  )
}

// The sections of the page as links (one step of indent per level under the highest one), the current one marked
const SectionLinks = ({ headings, active, onGo }) => {
  const top = Math.min(...headings.map((heading) => heading.level))
  return (
    <TocList>
      {headings.map((heading) => (
        <li key={heading.id} data-depth={Math.min(3, heading.level - top)}>
          <a href={`#${heading.id}`} aria-current={heading.id === active ? 'location' : undefined} onClick={onGo(heading.id)}>
            {heading.text}
          </a>
        </li>
      ))}
    </TocList>
  )
}

const OtherPageLinks = ({ pages, Wrapper = OtherPages, labelId, children }) => (
  <Wrapper aria-labelledby={labelId}>
    {children}
    <ul>
      {pages.map((page) => (
        <li key={page.slug}>
          <Link to={pagePath(page.slug)}><span>{page.name}</span><Icon name='chevronRight' aria-hidden='true' /></Link>
        </li>
      ))}
    </ul>
  </Wrapper>
)

// What the page's scroll says: the section being read (the last one whose title has passed the top third of the screen) and
// whether the customer has gone down a screen (for "Top"). A click on the index sets its section and, while the page glides
// there, the scroll does not take it back.
const useReading = (ids, enabled) => {
  const [active, setActive] = useState(null)
  const [scrolled, setScrolled] = useState(false)
  const lockedUntil = useRef(0)

  useEffect(() => {
    if (!enabled) return undefined
    let frame = 0
    const measure = () => {
      frame = 0
      setScrolled(window.scrollY > window.innerHeight)
      if (Date.now() < lockedUntil.current) return
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      let current = null
      ids.forEach((id) => {
        if (document.getElementById(id)?.getBoundingClientRect().top <= window.innerHeight / 3) current = id
      })
      setActive(atEnd && ids.length ? ids[ids.length - 1] : current)
    }
    const onScroll = () => { if (!frame) frame = window.requestAnimationFrame(measure) }
    // the customer takes the scroll back: the position decides again
    const release = () => { lockedUntil.current = 0 }
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('wheel', release, { passive: true })
    window.addEventListener('touchmove', release, { passive: true })
    window.addEventListener('keydown', release)
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('wheel', release)
      window.removeEventListener('touchmove', release)
      window.removeEventListener('keydown', release)
    }
  }, [ids, enabled])

  const lock = useCallback((id) => {
    lockedUntil.current = Date.now() + 1000
    setActive(id)
  }, [])
  return { active, scrolled, lock }
}

const DocumentPage = ({ cmsState, pageTitle, pageSlug }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const { width } = useWindowSize()
  const base = useId()
  const toggle = useRef(null)
  const [open, setOpen] = useState(false)
  const page = useCmsPage(cmsState, pageTitle)
  const others = useFooterPages(pageSlug)
  const wide = width >= WIDE
  const { headings } = page
  const hasIndex = headings.length >= MIN_SECTIONS
  const ids = useMemo(() => headings.map((heading) => heading.id), [headings])
  const { active, scrolled, lock } = useReading(ids, true)

  // a section can take the focus when the index sends the customer to it
  useEffect(() => {
    headings.forEach((heading) => document.getElementById(heading.id)?.setAttribute('tabindex', '-1'))
  }, [headings])

  const go = (id) => (event) => {
    event.preventDefault()
    const section = document.getElementById(id)
    if (!section) return
    lock(id)
    setOpen(false)
    section.scrollIntoView?.({ block: 'start', behavior: themeMotionEnabled(theme) && !prefersReducedMotion() ? 'smooth' : 'auto' })
    section.focus({ preventScroll: true })
  }
  const toTop = () => {
    window.scrollTo?.({ top: 0, behavior: themeMotionEnabled(theme) && !prefersReducedMotion() ? 'smooth' : 'auto' })
    document.getElementById(`${base}-title`)?.focus({ preventScroll: true })
  }
  const closeOnEscape = (event) => {
    if (event.key !== 'Escape' || !open) return
    event.stopPropagation()
    setOpen(false)
    toggle.current?.focus()
  }

  const side = hasIndex && wide
  const label = t('CMS_PAGE_INDEX', 'On this page')
  const meta = [
    page.updated && t('CMS_PAGE_UPDATED', 'Updated on _date_').replace('_date_', page.updated),
    t('CMS_PAGE_READ_MINUTES', '_minutes_ min read').replace('_minutes_', page.minutes)
  ].filter(Boolean)

  return (
    <>
      <Doc $side={side}>
        <Head $side={side}>
          <Breadcrumb trail={[['/', t('HOME', 'Home')], ['/pages', t('PAGES', 'Pages')]]} current={page.title} />
          <Title id={`${base}-title`} tabIndex={-1}>{page.title}</Title>
          <Meta>
            {meta.map((item, index) => (
              <React.Fragment key={item}>
                {index > 0 && <span aria-hidden='true'>·</span>}
                <span>{item}</span>
              </React.Fragment>
            ))}
          </Meta>
        </Head>
        {hasIndex && !wide && (
          <TocPhone onKeyDown={closeOnEscape}>
            <Button
              ref={toggle}
              appearance='outline'
              color='neutral'
              layout='multiline'
              align='start'
              fullWidth
              aria-expanded={open}
              aria-controls={`${base}-index`}
              iconEnd={<Icon name={open ? 'chevronUp' : 'chevronDown'} aria-hidden='true' />}
              onClick={() => setOpen(!open)}
            >
              <Icon name='unorderedList' aria-hidden='true' />
              <span>{t('CMS_PAGE_INDEX_BUTTON', 'On this page · _count_ sections').replace('_count_', headings.length)}</span>
            </Button>
            <TocPanel id={`${base}-index`} hidden={!open}>
              <nav aria-label={label}><SectionLinks headings={headings} active={active} onGo={go} /></nav>
            </TocPanel>
          </TocPhone>
        )}
        {side && (
          <Side>
            <TocSide aria-label={label}>
              <p aria-hidden='true'>{label}</p>
              <SectionLinks headings={headings} active={active} onGo={go} />
            </TocSide>
          </Side>
        )}
        <Main $side={side}>
          <article aria-labelledby={`${base}-title`}>
            <Prose data-doc-section='content-page-body' dangerouslySetInnerHTML={{ __html: page.html }} />
          </article>
          <End aria-labelledby={`${base}-end`} data-doc-section='content-page-end'>
            <h2 id={`${base}-end`}>{t('CMS_PAGE_DOUBT_TITLE', 'Still have a question?')}</h2>
            <p>{t('CMS_PAGE_DOUBT_TEXT', 'The help page answers the most common questions and has our contact details.')}</p>
            <Button appearance='outline' color='neutral' nativeButton={false} role='link' render={<Link to='/help' />}>
              {t('CMS_PAGE_GO_HELP', 'Go to help')}
            </Button>
            {others.length > 0 && (
              <OtherPageLinks pages={others} labelId={`${base}-others`}>
                <h3 id={`${base}-others`}>{t('CMS_PAGE_OTHER_PAGES', 'Other pages')}</h3>
              </OtherPageLinks>
            )}
          </End>
        </Main>
      </Doc>
      {!wide && scrolled && (
        <TopDock>
          <Button color='neutral' onClick={toTop}>
            <Icon name='arrowUp' aria-hidden='true' />
            <span>{t('CMS_PAGE_TOP', 'Top')}</span>
          </Button>
        </TopDock>
      )}
    </>
  )
}

const DocumentSkeleton = () => {
  const [, t] = useLanguage()
  const { width } = useWindowSize()
  const side = width >= WIDE
  return (
    <Doc $side={side} aria-busy='true' data-doc-state='loading'>
      <SrOnly role='status'>{t('LOADING', 'Loading')}</SrOnly>
      <Head $side={side} aria-hidden='true'>
        <SkeletonHead>
          <Skeleton width='46%' />
          <Skeleton width='70%' height='2.5em' />
          <Skeleton width='42%' />
        </SkeletonHead>
      </Head>
      {side && (
        <Side aria-hidden='true'>
          <SkeletonLines>{[88, 72, 80, 60, 76, 66].map((w, index) => <Skeleton key={index} width={`${w}%`} />)}</SkeletonLines>
        </Side>
      )}
      <Main $side={side} aria-hidden='true'>
        <SkeletonLines>
          {[100, 97, 92, 100, 88, 95, 60].map((w, index) => <Skeleton key={index} width={`${w}%`} />)}
        </SkeletonLines>
      </Main>
    </Doc>
  )
}

// The page does not exist: it says so, offers the pages the site's footer links to and the list of all of them
const DocumentMissing = ({ onPages, pageSlug }) => {
  const [, t] = useLanguage()
  const others = useFooterPages(pageSlug)
  const base = useId()
  return (
    <Doc data-doc-state='error'>
      <Head><Breadcrumb trail={[['/', t('HOME', 'Home')]]} current={t('PAGES', 'Pages')} /></Head>
      <Main>
        <NotFoundSource
          headingLevel='h1'
          icon='signpost'
          content={t('CMS_PAGE_NOT_FOUND_TITLE', 'This page does not exist')}
          statusMessage={t('CMS_PAGE_NOT_FOUND_TEXT', 'It may have moved or is no longer published.')}
        >
          <Button appearance='outline' color='neutral' onClick={() => onPages()}>
            {t('CMS_PAGE_ALL_PAGES', 'See all pages')}
          </Button>
        </NotFoundSource>
        {others.length > 0 && (
          <MissingList aria-labelledby={`${base}-maybe`}>
            <p id={`${base}-maybe`}><strong>{t('CMS_PAGE_MAYBE', 'You may be looking for:')}</strong></p>
            <ul>
              {others.map((page) => (
                <li key={page.slug}>
                  <Link to={pagePath(page.slug)}><span>{page.name}</span><Icon name='chevronRight' aria-hidden='true' /></Link>
                </li>
              ))}
            </ul>
          </MissingList>
        )}
      </Main>
    </Doc>
  )
}

/**
 * A content page as a document (`cms_page` template `document`, the default): a breadcrumb over the title, its date and the
 * minutes to read it, an index of its sections when it has three or more (beside the text on a wide screen, folded under
 * the title on a phone, with "Top" after a screen of scrolling), and at the end the way to the help and to the other
 * pages the site's footer links to. With fewer sections it is the reading page with the breadcrumb and the way out.
 */
export const DocumentCms = ({ cmsState, pageTitle, pageSlug, onPages }) => {
  const view = cmsViewState(cmsState)
  if (view === CMS_LOADING) return <DocumentSkeleton />
  if (view === CMS_MISSING) return <DocumentMissing onPages={onPages} pageSlug={pageSlug} />
  return <DocumentPage cmsState={cmsState} pageTitle={pageTitle} pageSlug={pageSlug} />
}

export default DocumentCms
