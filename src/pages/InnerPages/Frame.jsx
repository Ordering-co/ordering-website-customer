import React, { useLayoutEffect } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { HelmetTags } from '~/components/HelmetTags'
import { useSiteNavigation } from '~/utils/siteNavigation'
import { siteName } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { PageSections, sectionsToPaint } from '~ui/src/components/PageSections'
import { goTo } from '../Landing/chrome/navigate'
import { removeLandingSsr } from '../Landing/ssrSwap'
import { ReadError } from '../Landing/templates/editorial/Frame'
import { Band, HeroImage, HeroIn, HeroLine, HeroTitle, Wrap } from '../Landing/templates/editorial/styles'
import { Crumbs } from '../Catering/styles'
import { useCustomPage } from '../CustomPage/useCustomPage'
import { LandingChrome } from '../CustomPage/View'
import { useLiveSections } from '../PageSections/useLiveSections'
import { Edge, FigureList, FormBox, PageBand, Split } from './styles'

/**
 * The optional content of an inner page: the sections of the site's custom page of the same slug (its form, its FAQ…).
 * A site with no such page has none; `error` is a read that failed (not a missing page), `retry` asks again.
 */
export const useExtraSections = (slug) => {
  const extra = useCustomPage(slug)
  return {
    sections: extra.status === 'ready' ? sectionsToPaint(extra.page.sections) : [],
    error: extra.status === 'error',
    retry: extra.retry
  }
}

/** The frame of an inner page: the document's tags, the chosen home's header and footer around `main`. `slug` is its path's. */
export const InnerFrame = ({ slug, nav, description, children }) => {
  const theme = useTheme()
  const { navigation } = useSiteNavigation()
  useLayoutEffect(() => { removeLandingSsr() }, [])
  return (
    <>
      <HelmetTags
        page={slug}
        fullTitle
        helmetMetaTags={{ title: [nav, siteName(theme)].filter(Boolean).join(' · '), description }}
        canonicalUrl={`${typeof window === 'undefined' ? '' : window.location.origin}/${slug}`}
      />
      <LandingChrome navigation={navigation}>
        <main data-doc-section={`${slug}-page`} data-layout='editorial'>{children}</main>
      </LandingChrome>
    </>
  )
}

/** The top of an inner page: the breadcrumb, the page's only h1, a line and its actions; over `photo` when there is one. */
export const PageHero = ({ nav, title, line, photo, children }) => {
  const [, t] = useLanguage()
  const history = useHistory()
  return (
    <PageBand as='div' $photo={!!photo}>
      {photo && <HeroImage src={photo} alt='' decoding='async' />}
      <HeroIn>
        <Crumbs aria-label={t('CUSTOM_PAGE_BREADCRUMB', 'Breadcrumb')}>
          <ol>
            <li><a href='/' onClick={goTo(history, '/')}>{t('HOME', 'Home')}</a></li>
            <li><span aria-current='page'>{nav}</span></li>
          </ol>
        </Crumbs>
        <HeroTitle>{title}</HeroTitle>
        {line && <HeroLine>{line}</HeroLine>}
        {children}
      </HeroIn>
    </PageBand>
  )
}

/** A block of its own on the page's column: its sides are the page's and it is as wide as the bands. */
export const Contained = ({ children, ...rest }) => <Edge as='div' {...rest}><Wrap>{children}</Wrap></Edge>

/**
 * Big numbers with a line each (`[{ value, text }]`); a figure the project has no value for is left out. `contained` puts them
 * on the page's column (inside a band that already has it, they are not).
 */
export const Figures = ({ items, contained = false }) => {
  const shown = items.filter((item) => item.value)
  if (!shown.length) return null
  const list = (
    <FigureList $count={shown.length} data-inner-figures=''>
      {shown.map((item) => <li key={item.text}><b>{item.value}</b><span>{item.text}</span></li>)}
    </FigureList>
  )
  return contained ? <Contained>{list}</Contained> : list
}

/** A band with the page's words (`children`) and, beside them, the custom page's forms when it has any. */
export const FormBand = ({ id, tone, forms, slug, title, labelledBy, children }) => (
  <Band id={id} aria-labelledby={labelledBy} $tone={tone}>
    <Wrap>
      <Split $form={forms.length > 0}>
        {children}
        {forms.length > 0 && <FormBox data-inner-form=''><PageSections sections={forms} slug={slug} title={title} /></FormBox>}
      </Split>
    </Wrap>
  </Band>
)

/** The rest of the custom page's sections, and the way out of a read that failed. */
export const ExtraSections = ({ sections, error, retry, slug, title }) => {
  // the live sections' module loads when a section needs it: nothing paints until it has arrived, and one that did not load is the error
  const live = useLiveSections(sections)
  if (error || live.failed) return <Band as='div'><Wrap><ReadError retry={error ? retry : live.retry} /></Wrap></Band>
  return sections.length > 0 && live.ready ? <PageSections sections={sections} slug={slug} title={title} /> : null
}
