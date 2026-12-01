import React, { useEffect, useRef, useState } from 'react'
import { useTheme } from 'styled-components'

import {
  CartAside,
  ChipsBar,
  ChipsScroll,
  ChipsStart,
  EmptyMenu,
  FeaturedStrip,
  MenuBar,
  MenuMain,
  MenuResults,
  MenuRoot,
  MoreAction,
  Products,
  SearchSlot,
  CoverBar,
  Section,
  SideNav,
  TabsFrame
} from './storeMenuStyles'
import { StoreProductCard, StoreProductRow, StoreProductTile } from './StoreProduct'
import { SectionSkeleton } from './StoreMenuSkeleton'
import { DESKTOP_MIN_WIDTH } from './storePageTemplate'
import { useActiveCategory, useStickyBars } from './useMenuBars'
import { productSearchProps } from './productSearch'

import { useConfig } from '~components/contexts/ConfigContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Tabs, TabsIndicator, TabsList, TabsTrigger, slotTabsOptions } from '~ui/src/design-system/components/Tabs'
import { LazySearchScreen, SearchField as SearchScreenField } from '~ui/src/components/SearchScreen'
import { SEARCH_LAYOUT_DROPDOWN, searchLayout } from '~ui/src/components/SearchScreen/searchLayout'
import { Chip } from '~ui/src/design-system/components/Chip'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { MENU_BAR_ID, scrollToCategory } from '~ui/src/components/BusinessProductsCategories/scrollToCategory'
import { scrollBehavior } from '~/utils/themeMotion'

const FEATURED = 'featured'
// How many products of a category a store that loads its menu by pieces shows before "More"
const LAZY_PRODUCTS = 10

// Scrolls `scroller` sideways, and only it, until `item` is in view (scrollIntoView would also move the page)
const revealInRow = (scroller, item, theme) => {
  if (!scroller || !item || typeof scroller.scrollBy !== 'function') return
  const box = scroller.getBoundingClientRect()
  const rect = item.getBoundingClientRect()
  const left = rect.left < box.left ? rect.left - box.left : Math.max(0, rect.right - box.right)
  if (left) scroller.scrollBy({ left, behavior: scrollBehavior(theme) })
}

/**
 * The categories as tabs of the theme (the `line` layout: a scrolling row of text, a line under the tab that is
 * being read, no arrow: the row fades out where more tabs wait). The tab of the category under the fixed bars is
 * the selected one and the row moves to keep it in view.
 */
const CategoryTabs = ({ tabs, active, onPick, label }) => {
  const theme = useTheme()
  const listRef = useRef(null)
  const [fade, setFade] = useState(false)
  const key = tabs.map(tab => tab.id).join()

  useEffect(() => {
    const list = listRef.current
    const measure = () => {
      if (!list) return
      setFade(list.scrollWidth > list.clientWidth + 1 && Math.abs(list.scrollLeft) + list.clientWidth < list.scrollWidth - 1)
    }
    measure()
    list?.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      list?.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [key])

  useEffect(() => {
    revealInRow(listRef.current, listRef.current?.querySelector('[aria-selected="true"]'), theme)
  }, [active])

  const value = String(tabs.some(tab => tab.id === active) ? active : tabs[0]?.id)
  return (
    <TabsFrame data-fade={fade ? '' : undefined} data-doc-section='business-menu-categories'>
      <Tabs group='category_tabs' {...slotTabsOptions(theme, 'category_tabs', 'tabs', { size: 'md' })} variant='underline' layout='line' value={value}>
        <TabsList ref={listRef} activateOnFocus={false} aria-label={label}>
          {tabs.map(tab => (
            <TabsTrigger
              key={tab.id}
              value={String(tab.id)}
              data-doc-control='business-category-tab'
              data-doc-category-id={tab.id}
              data-doc-active={String(String(tab.id) === value)}
              onClick={() => onPick(tab)}
            >
              {tab.name}
            </TabsTrigger>
          ))}
          <TabsIndicator />
        </TabsList>
      </Tabs>
    </TabsFrame>
  )
}

// The product search : a field that opens the search screen; what it applies is the store's
// `handleChangeSearch`, which narrows the menu below. `search` are the screen's suggestions and count (productSearch).
const SearchField = ({ searchValue, onSearch, search }) => {
  const [, t] = useLanguage()
  return (
    <SearchScreenField
      {...search}
      search={searchValue}
      onSearch={onSearch}
      placeholder={t('SEARCH_PRODUCTS', 'Search Products')}
      dataDocControl='business-product-search-open'
    />
  )
}

// The showcase's chips: the search at the start of the bar, outside the row that scrolls (a button that opens the search
// screen, with the applied search as a chip that takes it away, or the dropdown's field), then a chip per category
const CategoryChips = React.forwardRef(({ tabs, active, onPick, searchValue, onSearch, search, withSearch = true }, ref) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [searching, setSearching] = useState(false)
  const opener = useRef(null)
  const barRef = useRef(null)
  const scrollRef = useRef(null)
  const dropdown = searchLayout(theme) === SEARCH_LAYOUT_DROPDOWN
  const setRefs = (node) => {
    barRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }

  // the row moves beside the search, which never scrolls: the active category is brought into the row's own box
  useEffect(() => {
    revealInRow(scrollRef.current, scrollRef.current?.querySelector('[data-doc-active=true]'), theme)
  }, [active])

  return (
    <ChipsBar ref={setRefs} id={MENU_BAR_ID} data-doc-section='business-menu-categories'>
      {/* the search stays outside the row that scrolls: always in view. The dropdown layout hangs from a field, so the
          search is one here, where the other layouts have a button */}
      {withSearch && (
        <ChipsStart>
          {dropdown
            ? (
              <div className='search-field'>
                <SearchField searchValue={searchValue} onSearch={onSearch} search={search} />
              </div>
              )
            : (
              <>
                <Button ref={opener} size='sm' shape='icon' appearance='outline' color='neutral' aria-label={t('SEARCH_PRODUCTS', 'Search Products')} aria-haspopup='dialog' data-doc-control='business-product-search-open' onClick={() => setSearching(true)}>
                  <Icon name='search' />
                </Button>
                {searchValue && (
                  <Chip size='sm' selected suffix={<Icon name='close' />} title={searchValue} aria-label={`${t('SEARCH_SCREEN_REMOVE', 'Remove search')}: ${searchValue}`} data-doc-control='business-product-search-applied' onClick={() => onSearch('')}>
                    {searchValue}
                  </Chip>
                )}
                {searching && (
                  <LazySearchScreen
                    {...search}
                    placeholder={t('SEARCH_PRODUCTS', 'Search Products')}
                    initialValue={searchValue || ''}
                    onSubmit={onSearch}
                    onClose={() => setSearching(false)}
                    finalFocus={opener}
                  />
                )}
              </>
              )}
        </ChipsStart>
      )}
      <ChipsScroll ref={scrollRef}>
        {tabs.map(tab => (
          <Button
            key={tab.id}
            size='sm'
            appearance={tab.id === active ? 'solid' : 'outline'}
            color={tab.id === active ? 'inverse' : 'neutral'}
            aria-pressed={tab.id === active}
            data-doc-control='business-category-tab'
            data-doc-category-id={tab.id}
            data-doc-active={String(tab.id === active)}
            onClick={() => onPick(tab)}
          >
            {tab.name}
          </Button>
        ))}
      </ChipsScroll>
    </ChipsBar>
  )
})

/**
 * The row of featured items: it scrolls sideways (a phone, and the direct menu's desktop) and fades out at its end while more wait
 * there, so a tile cut by the edge reads as "there is more" (the showcase's desktop wraps and has nothing to scroll).
 */
const FeaturedRow = ({ showcase, children }) => {
  const [row, setRow] = useState(null)
  const [more, setMore] = useState(false)
  useEffect(() => {
    if (!row) return undefined
    const measure = () => setMore(row.scrollWidth - row.clientWidth - Math.abs(row.scrollLeft) > 2)
    measure()
    row.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      row.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [row, children])
  return <FeaturedStrip ref={setRow} $showcase={showcase} data-more={more ? '' : undefined}>{children}</FeaturedStrip>
}

/**
 * The store page's menu in the three designs of `components.store_page.base.template` (the header is
 * BusinessBasicInformation's):
 *
 * - `cover` (classic): a bar that sticks under the header with the search and the categories as tabs (on a
 *   phone the search above the tabs; from the desktop cut the search at the start and the tabs on the same row);
 *   every section, the featured one too, is a grid of cards (text at the start, photo and "+" at the end).
 * - `menu` (direct menu): a bar that sticks under the header with the search and the categories as tabs; the
 *   featured products as a row of tiles and the others as rows (photo at the end, "+" in its corner). From the
 *   desktop cut the categories are a list beside the menu (two columns of rows) and the cart is beside it (`cart`; none, and the menu takes its width).
 * - `showcase` (visual showcase): a bar with the search (a chip that opens into the field) and the categories
 *   as chips; the featured as a row (a phone) or three columns (desktop) and the others as a grid of big photos.
 *
 * Choosing a category goes to its section (scrollToCategory, as the tabs always did) and never filters the
 * menu; only a store that loads its products by category (`lazy_load_products_recommended`) filters.
 * The category under the fixed bars is the one marked (scroll-spy). The menu is the store's: the products are
 * `categoryState.products`, which the search narrows; `onProductClick` opens a product's form and
 * `onProductAdd` is the "+".
 */
export const StoreMenu = ({
  variant,
  categories,
  business,
  currentCart,
  featured,
  categoryState,
  categorySelected,
  isLazy,
  isFiltered,
  searchValue,
  handleChangeSearch,
  onClickCategory,
  onProductClick,
  onProductAdd,
  onViewCart,
  handleUpdateProducts,
  handleSearchRedirect,
  before,
  back,
  cart
}) => {
  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const theme = useTheme()
  const { width } = useWindowSize()
  const showcase = variant === 'showcase'
  const cover = variant === 'cover'
  const desktop = width >= DESKTOP_MIN_WIDTH
  const aside = !showcase && !cover && desktop
  // the cart's column (a design without it, `menu_index_no_cart`, gets no `cart`): the grid is the list and the menu
  const cartColumn = aside && !!cart
  const rootRef = useRef(null)
  const barRef = useRef(null)

  const products = categoryState?.products ?? []
  const parentCategory = ['true', '1'].includes(configs?.use_parent_category?.value)
  const productsOf = (category) => products.filter(product => parentCategory
    ? category?.children?.some(child => child.category_id === product?.category_id)
    : product?.category_id === category?.id)
  const featuredProducts = featured ? products.filter(product => product.featured) : []

  // what the menu has to paint: a section per category with products (the store that filters by category has the
  // chosen one's products only)
  const sections = [
    ...(featuredProducts.length ? [{ id: FEATURED, name: t('FEATURED_ITEMS', 'Featured Items'), products: featuredProducts, featured: true }] : []),
    ...(isFiltered
      ? [{ id: categorySelected?.id, name: categorySelected?.name, products }]
      : categories.map(category => ({ id: category.id, name: category.name, products: productsOf(category), category })))
  ].filter(section => section.products.length > 0)
  // its tabs: those with a section; a store that loads by pieces lists every category (a tab loads it)
  const tabs = isFiltered
    ? []
    : [
        ...(featuredProducts.length ? [{ id: FEATURED, name: t('FEATURED_ITEMS', 'Featured Items') }] : []),
        ...(isLazy ? categories : categories.filter(category => productsOf(category).length > 0)).map(({ id, name }) => ({ id, name }))
      ]
  const read = useActiveCategory(tabs.map(tab => tab.id))
  // the first one until the page has reached a section
  const active = tabs.some(tab => tab.id === read) ? read : tabs[0]?.id
  useStickyBars(rootRef, barRef)
  const [{ parsePrice, optimizeImage }] = useUtils()
  const productSearch = productSearchProps({ business, products, parsePrice, t, optimizeImage, onProductClick, onProductAdd, currentCart, onViewCart })

  const jump = (tab) => {
    if (business?.lazy_load_products_recommended) {
      onClickCategory(tab)
      return
    }
    // a link to a product of a category keeps the page where it is
    if (window.location.search.includes('category') && window.location.search.includes('product')) return
    const section = document.getElementById(`category${tab?.id}`)
    scrollToCategory(section?.querySelector('.category-title') || section, theme)
  }

  const renderProduct = (product, section) => {
    const own = { product, currentCart, onProductClick, onProductAdd }
    if (cover) return <StoreProductCard key={product.id} {...own} handleUpdateProducts={handleUpdateProducts} />
    return showcase || section.featured
      ? <StoreProductTile key={product.id} {...own} featured={section.featured} />
      : <StoreProductRow key={product.id} {...own} />
  }

  const renderSection = (section) => {
    const shown = isLazy && !section.featured ? section.products.slice(0, LAZY_PRODUCTS) : section.products
    return (
      <Section key={section.id} id={`category${section.id}`} data-doc-section={section.featured ? 'business-featured-products' : 'business-category-products'} data-doc-category-id={section.id}>
        <div className='category-title'><h2>{section.name}</h2></div>
        {section.featured && !cover
          ? <FeaturedRow showcase={showcase}>{shown.map(product => renderProduct(product, section))}</FeaturedRow>
          : <Products $tiles={showcase} $cards={cover}>{shown.map(product => renderProduct(product, section))}</Products>}
        {isLazy && section.category && section.products.length > LAZY_PRODUCTS && (
          <MoreAction><Button appearance='outline' color='neutral' onClick={() => onClickCategory(section.category)}>{t('MORE', 'More')}</Button></MoreAction>
        )}
      </Section>
    )
  }

  // `before` (a business with professionals) brings its own product search over the same menu: one field, not two
  const search = !before && (
    <SearchSlot data-doc-control='business-product-search-term'>
      <SearchField searchValue={searchValue} onSearch={handleChangeSearch} search={productSearch} />
    </SearchSlot>
  )
  const empty = !categoryState?.loading && products.length === 0 && (
    <EmptyMenu>
      <NotFoundSource
        variant='empty'
        icon='shop'
        content={!searchValue ? t('NO_PRODUCTS_AVAILABLE', 'No products available right now') : t('NO_PRODUCTS_MATCH_FILTERS', 'No products match your filters')}
        subtitle={!searchValue ? t('NO_PRODUCTS_AVAILABLE_DESC', 'This business may update its menu later.') : t('TRY_CLEARING_FILTERS', 'Try clearing your filters or search.')}
        btnTitle={!searchValue ? (handleSearchRedirect ? t('SEARCH_REDIRECT', 'Go to Businesses') : null) : t('CLEAR_FILTERS', 'Clear filters')}
        onClickButton={!searchValue ? handleSearchRedirect : () => handleChangeSearch('')}
      />
    </EmptyMenu>
  )

  return (
    <MenuRoot ref={rootRef} id='wrapper-categories' $aside={aside} $cart={cartColumn} data-doc-section='business-menu' data-doc-variant={variant}>
      {aside && !isFiltered && tabs.length > 0 && (
        <SideNav aria-label={t('CATEGORIES', 'Categories')} data-doc-section='business-menu-index-list'>
          {tabs.map(tab => (
            <Button
              key={tab.id}
              size='sm'
              fullWidth
              align='start'
              color={tab.id === active ? 'primary' : 'neutral'}
              appearance={tab.id === active ? 'tonal' : 'ghost'}
              aria-current={tab.id === active ? 'location' : undefined}
              data-doc-control='business-category-tab'
              data-doc-category-id={tab.id}
              data-doc-active={String(tab.id === active)}
              onClick={() => jump(tab)}
            >
              {tab.name}
            </Button>
          ))}
        </SideNav>
      )}
      {/* with no side list (a filtered menu) the grid's first column is the menu's own */}
      {aside && (isFiltered || tabs.length === 0) && <div />}
      <MenuMain id='businessProductList'>
        {before}
        {isFiltered && back}
        {cover && (search || tabs.length > 0) && (
          <CoverBar ref={barRef} id={MENU_BAR_ID} data-doc-section='business-menu-bar'>
            {search}
            {tabs.length > 0 && <CategoryTabs tabs={tabs} active={active} onPick={jump} label={t('CATEGORIES', 'Categories')} />}
          </CoverBar>
        )}
        {!showcase && !cover && (search || (!desktop && tabs.length > 0)) && (
          <MenuBar ref={barRef} id={MENU_BAR_ID} data-doc-section='business-menu-bar'>
            {search}
            {!desktop && tabs.length > 0 && <CategoryTabs tabs={tabs} active={active} onPick={jump} label={t('CATEGORIES', 'Categories')} />}
          </MenuBar>
        )}
        {showcase && (
          <CategoryChips ref={barRef} tabs={tabs} active={active} onPick={jump} withSearch={!before} searchValue={searchValue} onSearch={handleChangeSearch} search={productSearch} />
        )}
        <MenuResults data-doc-section='business-menu-products' data-doc-product-count={products.length}>
          {sections.map(renderSection)}
          {categoryState?.loading && <SectionSkeleton variant={variant} items={3} />}
          {empty}
        </MenuResults>
      </MenuMain>
      {/* tabIndex -1: the header's cart icon takes the focus here (storeCartInPage) instead of opening the drawer */}
      {cartColumn && <CartAside data-doc-section='business-cart-aside' tabIndex={-1} aria-label={t('YOUR_CART', 'Your cart')}>{cart}</CartAside>}
    </MenuRoot>
  )
}
