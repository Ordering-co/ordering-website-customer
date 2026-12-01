import React, { useLayoutEffect } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { siteMode, siteName, singleStoreSlug } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { PageNotFound } from '~ui/src/components/PageNotFound'
import { LandingFooter } from '../Landing/chrome/Footer'
import { LandingHeader } from '../Landing/chrome/Header'
import { goTo } from '../Landing/chrome/navigate'
import { OrderLink } from '../Landing/sections/shared/OrderLink'
import { SectionHead, SectionInner, SectionRoot, SkeletonBlock, SkeletonGrid } from '../Landing/sections/shared/styles'
import { DishCard } from '../Landing/templates/shared/DishCard'
import { Dishes } from '../Landing/templates/menu/styles'
import { removeLandingSsr } from '../Landing/ssrSwap'
import { useMainStore } from '../Landing/useFranchiseStores'
import { HomePageStyle } from '../CustomPage/landingSections'
import { Crumbs, Head, HeadInner, Notice, Title } from '../CustomPage/styles'
import { tagHeading } from './tagsRoutes'

/** What the header and the footer of the marketing page read of the store: the one store's slug, a franchise's main store. */
export const useChromeStore = () => {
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
 * The body of a category's page (`/tags/<slug>`, docs/FULL_WEBSITE.md "Category pages"): the home page's header and footer around the
 * category's name, a link to order and its dishes (photo, name, price). Without head tags or reads of its own, so the client's page
 * (index.jsx) and the Worker's server render (ssr/render.jsx) paint the same markup.
 * @param {{ category: { name: string, dishes: object[] }|null, status: 'loading'|'ready'|'error'|'not_found', retry?: Function, navigation: object|null }} props
 */
export const TagPageView = ({ category, status, retry, navigation = null }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const store = useChromeStore()
  useLayoutEffect(() => {
    if (status !== 'loading') removeLandingSsr()
  }, [status])

  const brandName = siteMode(theme) === 'single_store' ? undefined : siteName(theme) || undefined
  const heading = status === 'ready' ? tagHeading(category) : ''
  return (
    <>
      <HomePageStyle />
      <LandingHeader store={store} brandName={brandName} sectionKeys={[]} navigation={navigation} />
      <main>
        {status === 'loading' && <Loading />}
        {status === 'error' && <LoadFailed retry={retry} />}
        {status === 'not_found' && <PageNotFound />}
        {status === 'ready' && (
          <>
            <Head>
              <HeadInner>
                <Breadcrumb name={heading} />
                <Title>{heading}</Title>
              </HeadInner>
            </Head>
            <SectionRoot data-landing-section='tag'>
              <SectionInner>
                <SectionHead><OrderLink size='lg'>{t('ORDER_NOW', 'Order now')}</OrderLink></SectionHead>
                <Dishes>
                  {category.dishes.map((dish) => <li key={dish.id}><DishCard dish={dish} variant='row' /></li>)}
                </Dishes>
              </SectionInner>
            </SectionRoot>
          </>
        )}
      </main>
      <LandingFooter store={store} brandName={brandName} navigation={navigation} />
    </>
  )
}
