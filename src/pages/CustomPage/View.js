import React, { useLayoutEffect } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { siteMode, siteName, singleStoreSlug } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { PageSections } from '~ui/src/components/PageSections'
import { LandingFooter } from '../Landing/chrome/Footer'
import { LandingHeader } from '../Landing/chrome/Header'
import { goTo } from '../Landing/chrome/navigate'
import { useLandingSections } from '../Landing/templates'
import { FooterBleed } from '../Landing/templates/shared/FooterBleed'
import { SectionInner, SectionRoot, SkeletonBlock, SkeletonGrid } from '../Landing/sections/shared/styles'
import { useMainStore } from '../Landing/useFranchiseStores'
import { removeLandingSsr } from '../Landing/ssrSwap'
import { useLiveSections } from '../PageSections/useLiveSections'
import { HomePageStyle } from './landingSections'
import { Crumbs, Head, HeadInner, Notice, Title } from './styles'

// What the header and the footer of the marketing page read of the store: the one store's slug, a franchise's main store, none in a marketplace
const useChromeStore = () => {
  const theme = useTheme()
  const main = useMainStore()
  return siteMode(theme) === 'franchise' ? main.store : singleStoreSlug(theme, settings)
}

const Breadcrumb = ({ name }) => {
  const [, t] = useLanguage()
  const history = useHistory()
  return (
    <nav aria-label={t('CUSTOM_PAGE_BREADCRUMB', 'Breadcrumb')}>
      <Crumbs>
        <li><a href='/' onClick={goTo(history, '/')}>{t('HOME', 'Home')}</a></li>
        <li><span aria-current='page'>{name}</span></li>
      </Crumbs>
    </nav>
  )
}

// the heading's shape while the page loads: the name's bar and a block of the section's size
const Loading = () => (
  <SectionRoot aria-busy='true'>
    <SectionInner aria-hidden='true'>
      <SkeletonBlock $width='40%' />
      <SkeletonGrid><SkeletonBlock $ratio='4 / 3' /></SkeletonGrid>
    </SectionInner>
  </SectionRoot>
)

const LoadFailed = ({ retry }) => {
  const [, t] = useLanguage()
  return (
    <SectionRoot>
      <SectionInner>
        <Notice role='alert'>
          <p>{t('CUSTOM_PAGE_LOAD_ERROR', 'We could not load this page.')}</p>
          <Button onClick={retry}>{t('RETRY', 'Retry')}</Button>
        </Notice>
      </SectionInner>
    </SectionRoot>
  )
}

/**
 * The chosen home's header and footer (`navigation`: the site's, or null for the v1 ones) around `children`, with the home's own
 * styles: the chrome of every page of a Full Website that is not the home itself (custom pages, the inner pages). Each design
 * of the home registers its own `Header` and `Footer` (src/pages/Landing/templates); the generic ones stand in for a design
 * with none, for the marketplace (its header is the app's) and while the design's chunk loads.
 */
export const LandingChrome = ({ navigation, children }) => {
  const theme = useTheme()
  const store = useChromeStore()
  const { sections: map } = useLandingSections(theme)
  const own = siteMode(theme) === 'marketplace' ? undefined : map
  const Header = own?.Header
  const Footer = own?.Footer
  const brandName = siteMode(theme) === 'single_store' ? undefined : siteName(theme) || undefined
  return (
    <>
      <HomePageStyle />
      {Header ? <Header /> : <LandingHeader store={store} brandName={brandName} sectionKeys={[]} navigation={navigation} />}
      {children}
      {Footer ? <><Footer /><FooterBleed /></> : <LandingFooter store={store} brandName={brandName} navigation={navigation} />}
    </>
  )
}

/**
 * The body of a custom page of a Full Website (`/page/:slug`, docs/FULL_WEBSITE.md): the home page's header and footer
 * around the page's name and its sections. Without the head tags or any read of its own, so the client's page
 * (index.js) and the Worker's server render (ssr/render.jsx) paint the same markup.
 * @param {{ page: object|null, status: 'loading'|'ready'|'error', retry?: Function, navigation: object|null }} props
 *   `navigation`: the site's navigation (`GET site_content/navigation`) or null for the v1 header and footer.
 */
export const CustomPageView = ({ page, status: pageStatus, retry: retryPage, navigation }) => {
  // the live sections' module comes in when the page has one (useLiveSections): until then the page reads as loading (the
  // server's markup stays), and a module that did not load is the page's error
  const live = useLiveSections(page?.sections)
  const status = pageStatus === 'ready' && !live.ready ? (live.failed ? 'error' : 'loading') : pageStatus
  const retry = pageStatus === 'ready' && live.failed ? live.retry : retryPage
  useLayoutEffect(() => {
    if (status !== 'loading') removeLandingSsr()
  }, [status])

  return (
    <LandingChrome navigation={navigation}>
      <main>
        {status === 'loading' && <Loading />}
        {status === 'error' && <LoadFailed retry={retry} />}
        {status === 'ready' && (
          <>
            <Head>
              <HeadInner>
                <Breadcrumb name={page.name} />
                <Title>{page.name}</Title>
              </HeadInner>
            </Head>
            <PageSections sections={page.sections} slug={page.slug} title={page.name} />
          </>
        )}
      </main>
    </LandingChrome>
  )
}
