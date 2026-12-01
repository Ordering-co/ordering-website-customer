import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BusinessStickyHeader } from '~ui/src/components/BusinessStickyHeader'
import { Button } from '~ui/src/design-system/components/Button'
import { OrderContextChip } from '~ui/src/components/Header/OrderContextChip'
import { Header, HeaderStoreSlot, InnerHeader, LeftHeader, LeftSide, LogoHeader, LogoHeaderName, RightHeader } from '~ui/src/components/Header/styles'
import { HEADER_LOGO_ATTRIBUTE, HEADER_LOGO_TEXT_ATTRIBUTE, HEADER_STORE_SLOT_ATTRIBUTE } from '~ui/src/components/Header/behindHeader'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { buildAppTheme } from '~/utils/appTheme'
import { THEMES } from '~ui/src/design-system/preview/themes'

// Single Restaurant's header row on the store page, as Header/index.js composes it: the menu, the
// brand's logo, the store's slot after it (the name, once the page's own has gone behind the header) and the
// order context chip, over the real styled parts. A phone-sized isotype stands for the logo.
const name = 'Synthetic Market Kitchen'
const textBrand = 'Demo Kitchen 日式简餐'
const isotype = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="45" height="45"><circle cx="22" cy="22" r="22" fill="#c00"/></svg>')}`

// the chip comes with the scroll, as in the app (Header/index.js); `brand` is the logo's image or only a name
const StoreHeader = ({ brand: initialBrand, language, back, sameName, behavior, checkout }) => {
  const [chip, setChip] = useState(false)
  // a first visit with no cached logo: the site's name first, the image when `single_store_logo` arrives (Header/index.js)
  const [brand, setBrand] = useState(initialBrand)
  useEffect(() => {
    const onScroll = () => setChip(window.scrollY > 0)
    window.addEventListener('scroll', onScroll)
    window.swapBrand = setBrand
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <>
      <Header data-app-header='' data-scroll-behavior={behavior}>
        <InnerHeader>
          <LeftSide>
            <LeftHeader id='left-side' data-single-store=''>
              <Button shape='icon' aria-label='Menu' />
              <LogoHeader {...{ [HEADER_LOGO_ATTRIBUTE]: '' }} {...(brand === 'text' && { [HEADER_LOGO_TEXT_ATTRIBUTE]: textBrand })} aria-label='Go to home' $keepWidth={brand === 'image'}>
                {brand === 'image' ? <img alt='Logo' src={isotype} /> : <LogoHeaderName>{textBrand}</LogoHeaderName>}
              </LogoHeader>
              <HeaderStoreSlot {...{ [HEADER_STORE_SLOT_ATTRIBUTE]: '' }} />
              {chip && <OrderContextChip icon='clockOutline' label='ASAP' />}
            </LeftHeader>
          </LeftSide>
          <RightHeader id='right-side'>
            {language && <Button aria-label='Language' style={{ minWidth: '89px' }}>EN</Button>}
            <Button shape='icon' aria-label='Cart' />
          </RightHeader>
        </InnerHeader>
      </Header>
      {/* checkout (and any page that is not the store's own) has no store bar: the header is the same */}
      {!checkout && <h1 id='business_name'>{sameName ? textBrand : name}</h1>}
      {!checkout && <BusinessStickyHeader name={sameName ? textBrand : name} onBack={back ? () => {} : undefined} brand={brand === 'image' ? { kind: 'store', logoSrc: isotype } : undefined} />}
      <div style={{ minHeight: '150dvh' }} />
    </>
  )
}

window.mountStoreHeader = (themeId, { rtl = false, brand = 'image', language = false, back = false, sameName = false, behavior = 'fixed', checkout = false } = {}) => {
  const { theme } = THEMES.find(({ id }) => id === themeId)
  const values = structuredClone(theme.values)
  values.components.header.base.scroll_behavior = behavior
  createRoot(document.body.appendChild(document.createElement('main'))).render(
    <ThemeProvider theme={buildAppTheme(null, { version: 2, values })} direction={rtl ? 'rtl' : undefined}>
      <StoreHeader brand={brand} language={language} back={back} sameName={sameName} behavior={behavior} checkout={checkout} />
    </ThemeProvider>
  )
}
