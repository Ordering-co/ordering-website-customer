import React, { useEffect, useLayoutEffect, useState } from 'react'
import { useTheme } from 'styled-components'
import { useApi } from '~components/contexts/ApiContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { SpinnerLoader } from '~ui/src/components/SpinnerLoader'
import { useLandingSections } from './templates'
import { FooterBleed } from './templates/shared/FooterBleed'
import { LandingHead } from './LandingHead'
import { removeLandingSsr, takeLandingSeed } from './ssrSwap'
import { seedLanding } from './useFranchiseStores'

// the tags are the app's own: the server's render (no effects) leaves them to the Worker. Its state is its own, so the
// page's sections are not painted again for it
const BrowserHead = () => {
  const [inBrowser, setInBrowser] = useState(false)
  useEffect(() => setInBrowser(true), [])
  return inBrowser ? <LandingHead /> : null
}

/**
 * Marketing home page of a full website (`pages.landing`, route '/'): the
 * visible sections of the theme, in its order, from the map of the site's
 * type and design (`components.landing.base.template`; the marketplace has
 * one of its own and can supply a ServerFooter when the app's footer is outside the route). A section the map does not have paints nothing, not an empty box.
 *
 * Its first render is what the Worker painted on the server (src/pages/Landing/ssr):
 * once mounted, the server's markup goes away (ssrSwap.js) in the same frame.
 */
export const LandingPage = ({ server = false, notificationState, enabledLanguages }) => {
  const theme = useTheme()
  const [ordering] = useApi()
  // The store's (or franchise's) data the Worker already read (window.__LANDING__) goes into the hook's cache before the
  // first render, so the sections paint with it, as the server's markup did, and ask for nothing.
  const [seededLanguages] = useState(() => {
    if (server) return null
    const seed = takeLandingSeed()
    if (seed?.business || seed?.franchiseStores) seedLanding(ordering?.root, theme, seed)
    return seed?.enabledLanguages
  })
  const { sections } = usePageSections('landing')
  // The map of the site's type and design (templates/index.js, which has the contract of a map: a key of `pages.landing`
  // to a component with no props, plus the optional `Header`, `Footer` and `OrderBar`) is a chunk of its own. The server's
  // markup stays until the design is there to take its place, so the visitor never sees a hole between the two.
  const { sections: map, ready } = useLandingSections(theme)
  useLayoutEffect(() => { if (ready) removeLandingSsr() }, [ready])
  if (!ready) return <SpinnerLoader delayMs={600} />
  if (!map) return <main />
  const { Header, Footer, OrderBar, ServerFooter } = map
  return (
    <>
      <BrowserHead />
      {Header && <Header isServer={server} notificationState={notificationState} enabledLanguages={enabledLanguages ?? seededLanguages} />}
      <main>
        {sections.filter((section) => section.visible && map[section.key]).map((section) => {
          const Section = map[section.key]
          return <Section key={section.key} />
        })}
      </main>
      {Footer && <Footer />}
      {server && ServerFooter && <ServerFooter />}
      {Footer && <FooterBleed />}
      {OrderBar && <OrderBar />}
    </>
  )
}

export default LandingPage
