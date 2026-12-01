import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { goTo } from '../../chrome/navigate'
import { useMainStore } from '../../useFranchiseStores'
import { useStoreLanding } from '../../useStoreLanding'
import { Band, Block, Head, Notice, TextLink, Title, Wrap } from './styles'
import { cateringOf, safeHref } from './text'

/**
 * One read of the main store (`menu` or `deals`) with how it is going: `loading` while the stores or the read load,
 * `error` and `retry` for the one that failed (the stores first: without them there is no main store). A franchise with
 * no store is not an error: `data` stays null.
 */
export const useMainRead = (resource) => {
  const main = useMainStore()
  const read = useStoreLanding(main.store, [resource])[resource]
  const failed = main.error ? main : read.error ? read : null
  return { data: read.data, loading: main.loading || read.loading, error: failed?.error || null, retry: failed?.retry }
}

/**
 * The menu and the deals of the main store, and what each band takes of them (`cateringOf`): `trays` for the catering band,
 * `grid` for the menu's. `loading` while either read loads (the grid waits for the deals so that nothing moves from the
 * grid to the band); `menu` and `deals` are the reads themselves, with their `error` and `retry`.
 */
export const useCatering = () => {
  const menu = useMainRead('menu')
  const deals = useMainRead('deals')
  return { menu, deals, loading: menu.loading || deals.loading, ...cateringOf(menu.data, deals.data) }
}

/** A link to the order flow (`menuPath`): a plain click navigates inside the app. `as` the editorial link by default. */
export const OrderAnchor = ({ as: Link = TextLink, children, ...rest }) => {
  const theme = useTheme()
  const history = useHistory()
  const path = menuPath(theme)
  return <Link {...rest} href={path} onClick={goTo(history, path)}>{children}</Link>
}

/**
 * `link(url)`: what the `<a>` of a link the brand wrote takes, or null when it cannot be followed (`safeHref`). A path of
 * this site navigates inside the app; an address elsewhere opens in a tab of its own.
 */
export const useBrandLink = () => {
  const history = useHistory()
  return (value) => {
    const href = safeHref(value)
    if (!href) return null
    if (href.startsWith('/')) return { href, onClick: goTo(history, href) }
    return /^https?:/i.test(href) ? { href, target: '_blank', rel: 'noopener noreferrer' } : { href }
  }
}

/** The failed read and the way out. */
export const ReadError = ({ retry, ...rest }) => {
  const [, t] = useLanguage()
  return (
    <Notice role='alert' {...rest}>
      <p>{t('LANDING_LOAD_ERROR', 'We could not load this restaurant.')}</p>
      <Button type='button' onClick={retry}>{t('RETRY', 'Retry')}</Button>
    </Notice>
  )
}

/**
 * The band of a section of the home: `<section id="landing-<name>">` named by its h2, with `action` (a link) at its end.
 * `tone`: `paper` (the page), `grey` (the quiet surface) or `ink` (the inverse one).
 */
export const Section = ({ name, title, action, tone = 'paper', children }) => (
  <Band id={`landing-${name}`} data-landing-section={name} aria-labelledby={`landing-${name}-title`} $tone={tone}>
    <Wrap>
      <Head>
        <Title id={`landing-${name}-title`}>{title}</Title>
        {action}
      </Head>
      {children}
    </Wrap>
  </Band>
)

/** What a section shows while it loads: a title bar and a block in the shape of its content. */
export const Skeleton = ({ name, tone = 'paper', ratio = '3 / 1' }) => (
  <Band id={`landing-${name}`} data-landing-section={name} aria-busy='true' $tone={tone}>
    <Wrap aria-hidden='true'>
      <Head><Block $tone={tone} $ratio='12 / 1' $width='30%' /></Head>
      <Block $tone={tone} $ratio={ratio} />
    </Wrap>
  </Band>
)
