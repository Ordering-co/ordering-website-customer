import React from 'react'
import styled, { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'

import {
  CartAside,
  CartBox,
  ChipsBar,
  ChipsScroll,
  ChipsStart,
  CoverBar,
  MenuBar,
  MenuMain,
  MenuRoot,
  ProductCard,
  ProductPhoto,
  ProductRow,
  ProductTile,
  Products,
  SearchSlot,
  Section,
  SideNav,
  TabsFrame
} from './storeMenuStyles'
import { Title } from './styles'
import { DESKTOP_MIN_WIDTH } from './storePageTemplate'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Tabs, TabsList, TabsTrigger, slotTabsOptions } from '~ui/src/design-system/components/Tabs'
import { SearchBar } from '~ui/src/components/SearchBar'
import { themeRadius } from '~/utils/themeTokens'

/* The loading skeleton of the store page's menu. RULE : it is the SAME structure as the design that is
   selected (components.store_page.base.template), built with the same styled pieces as StoreMenu (the same grid, bar,
   rows, cards and tiles), so what the page paints when it loads is in the place the skeleton had it: the categories'
   column and the cart beside the direct menu, the bar with the search and the tabs of the classic, the chips of the
   showcase. A control keeps the real one's box (a Button, the search field) and only its content is a placeholder.
   Every placeholder takes the line height of the text it stands for. Nothing in it can be focused or sticks. */
const Scope = styled(MenuRoot)`
  pointer-events: none;
  .react-loading-skeleton {
    line-height: inherit;
  }
  /* the bars are the page's own flow here: they stick when the menu is there */
  ${MenuBar}, ${CoverBar}, ${ChipsBar} {
    position: static;
  }
`

/* A control the content has, with its box and a placeholder over it (the real control is not painted) */
const Ghost = styled.div`
  position: relative;
  > .ghost-box {
    visibility: hidden;
  }
  > .ghost-fill {
    position: absolute;
    inset: 0;
    display: block;
    overflow: hidden;
    border-radius: ${({ theme }) => themeRadius(theme, 'md', 'search_bar')};
  }
  > .ghost-fill .react-loading-skeleton {
    display: block;
    height: 100%;
  }
`

const SearchGhost = () => (
  <SearchSlot>
    <Ghost aria-hidden='true'>
      <div className='ghost-box'><SearchBar baseInput onSearch={() => {}} search='' /></div>
      <Skeleton containerClassName='ghost-fill' />
    </Ghost>
  </SearchSlot>
)

const TAB_WIDTHS = ['4em', '5em', '3.5em', '4.5em', '4em']

const TabsGhost = () => {
  const theme = useTheme()
  return (
    <TabsFrame data-doc-section='business-menu-categories' aria-hidden='true'>
      <Tabs group='category_tabs' {...slotTabsOptions(theme, 'category_tabs', 'tabs', { size: 'md' })} variant='underline' layout='line' value='0'>
        <TabsList>
          {TAB_WIDTHS.map((width, i) => (
            <TabsTrigger key={i} value={String(i)} tabIndex={-1}><Skeleton width={width} /></TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </TabsFrame>
  )
}

const ChipsGhost = () => {
  const [, t] = useLanguage()
  return (
    <ChipsBar data-doc-section='business-menu-categories' aria-hidden='true'>
      <ChipsStart>
        <Button size='sm' shape='icon' appearance='outline' color='neutral' tabIndex={-1} aria-label={t('SEARCH_PRODUCTS', 'Search Products')}><Icon name='search' /></Button>
      </ChipsStart>
      <ChipsScroll>
        {TAB_WIDTHS.map((width, i) => (
          <Button key={i} size='sm' appearance='outline' color='neutral' tabIndex={-1}><Skeleton width={width} /></Button>
        ))}
      </ChipsScroll>
    </ChipsBar>
  )
}

const SideNavGhost = () => (
  <SideNav aria-hidden='true' data-doc-section='business-menu-index-list'>
    {TAB_WIDTHS.map((width, i) => (
      <Button key={i} size='sm' fullWidth align='start' color='neutral' appearance='ghost' tabIndex={-1}><Skeleton width={width} /></Button>
    ))}
  </SideNav>
)

const CartGhost = () => (
  <CartAside data-doc-section='business-cart-aside' aria-hidden='true'>
    <CartBox>
      <Title><Skeleton width='40%' /></Title>
      <Skeleton height='6em' />
    </CartBox>
  </CartAside>
)

const RowGhost = () => (
  <ProductRow data-skeleton-item=''>
    <div className='info'>
      <h3><Skeleton width='60%' /></h3>
      <div className='description'><Skeleton count={2} /></div>
      <Skeleton width='25%' />
    </div>
    <ProductPhoto><Skeleton containerClassName='photo-skeleton' borderRadius='inherit' width='100%' height='100%' /></ProductPhoto>
  </ProductRow>
)

const CardGhost = () => (
  <ProductCard data-skeleton-item=''>
    <div className='info'>
      <h3><Skeleton width='60%' /></h3>
      <div className='description'><Skeleton count={2} /></div>
      <div className='bottom'><Skeleton width='5em' /></div>
    </div>
    <ProductPhoto $card><Skeleton containerClassName='photo-skeleton' borderRadius='inherit' width='100%' height='100%' /></ProductPhoto>
  </ProductCard>
)

const TileGhost = () => (
  <ProductTile data-skeleton-item=''>
    <ProductPhoto $tile><Skeleton containerClassName='photo-skeleton' borderRadius='inherit' width='100%' height='100%' /></ProductPhoto>
    <h3><Skeleton width='70%' /></h3>
    <Skeleton width='30%' />
  </ProductTile>
)

const PIECE = { menu: RowGhost, cover: CardGhost, showcase: TileGhost }

/** A section of the menu while it loads: the title and the products of the design (`variant`: menu, cover or showcase) */
export const SectionSkeleton = ({ variant, items = 4 }) => {
  const Piece = PIECE[variant] ?? RowGhost
  return (
    <Section aria-hidden='true'>
      <div className='category-title'><h2><Skeleton width='8em' /></h2></div>
      <Products $tiles={variant === 'showcase'} $cards={variant === 'cover'}>
        {[...Array(items).keys()].map(i => <Piece key={i} />)}
      </Products>
    </Section>
  )
}

/**
 * The menu's skeleton, in the design `variant` of `storePageVariant`; `cart` is whether the design has the store's cart
 * in a column beside the menu (`storeCartColumn`). The header's own skeleton is BusinessBasicInformation's.
 */
export const StoreMenuSkeleton = ({ variant, cart }) => {
  const { width } = useWindowSize()
  const showcase = variant === 'showcase'
  const cover = variant === 'cover'
  const aside = !showcase && !cover && width >= DESKTOP_MIN_WIDTH
  const desktop = width >= DESKTOP_MIN_WIDTH
  return (
    <Scope $aside={aside} $cart={aside && !!cart} id='wrapper-categories-skeleton' data-doc-section='business-menu' data-doc-variant={variant} data-skeleton='' aria-busy='true'>
      {aside && <SideNavGhost />}
      <MenuMain>
        {cover && (
          <CoverBar data-doc-section='business-menu-bar'>
            <SearchGhost />
            <TabsGhost />
          </CoverBar>
        )}
        {!showcase && !cover && (
          <MenuBar data-doc-section='business-menu-bar'>
            <SearchGhost />
            {!desktop && <TabsGhost />}
          </MenuBar>
        )}
        {showcase && <ChipsGhost />}
        <SectionSkeleton variant={variant} />
        <SectionSkeleton variant={variant} />
      </MenuMain>
      {aside && cart && <CartGhost />}
    </Scope>
  )
}
