import React from 'react'
import styled, { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button as BaseButton } from '~ui/src/design-system/components/Button'
import { Choice } from '~ui/src/design-system/components/Choice'
import { RadioGroup } from '~ui/src/design-system/components/Checkbox'
import { Stepper } from '~ui/src/design-system/components/Stepper'
import { GroupFrame } from '~ui/src/components/ProductOption/GroupFrame'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Tabs, TabsList, TabsTrigger, slotTabsOptions } from '~ui/src/design-system/components/Tabs'
import { slotButtonOptions, slotSize, themeSlot } from '~/utils/themeGroups'
import { themeHidden, themeVisible } from '~/utils/themeVisibility'
import { productModalLayout } from './productModalSettings'
import { themeRadius } from '~/utils/themeTokens'
import {
  AddAction,
  Divider,
  ProductActions,
  ProductContainer,
  ProductDescription,
  ProductEdition,
  ProductFormTitle,
  ProductInfo,
  ProductMain,
  ProductName,
  ProductNameRow,
  ProductNavigation,
  NavigationChips,
  NavigationTrack,
  NavigationViewport,
  PriceContent,
  Properties,
  SwiperWrapper,
  TitleWrapper,
  WrapperImage,
  WrapperSubOption
} from './styles'

// Not a box of its own: the container's grid and the form's flow see the pieces as their own children.
// A placeholder takes the line height of the text it stands for.
const SkeletonFrame = styled.div`
  display: contents;
  pointer-events: none;
  .react-loading-skeleton {
    line-height: inherit;
  }
  /* the navigation is in the flow here; the action bar is the window's footer and keeps its place */
  ${ProductNavigation} {
    position: static;
  }
`

// A control the content has, with its box and a placeholder over it (the real control is not painted)
const Ghost = styled.div`
  position: relative;
  display: flex;
  min-width: 0;
  > .ghost-box {
    visibility: hidden;
    width: 100%;
  }
  > .ghost-fill {
    position: absolute;
    inset: 0;
    display: block;
    overflow: hidden;
    border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  }
  > .ghost-fill .react-loading-skeleton {
    display: block;
    height: 100%;
  }
`

// The photo covers the gallery's box (its ratio and its height are the gallery's)
const PhotoFill = styled.div`
  position: absolute;
  inset: 0;
  .react-loading-skeleton {
    display: block;
    height: 100%;
    border-radius: 0;
  }
`

// the product window while the product loads (the menu's product the form asks the API for, or the
// product a link opens), with the structure of the layout the theme chose (`components.product_modal.base.layout`:
// card, showcase, sheet, steps). It is made of the pieces the form is made of, in the same boxes: the photo's frame
// and its ratio, the title row, the description, the price, the option groups (their header and their rows) and the
// action bar with the stepper and the add button, so the window does not move when the product arrives. The
// controls that keep a box (the stepper, the add button) are the real ones, hidden under a placeholder. Nothing in
// it is focusable: the whole is inert and hidden from assistive technology, and `aria-busy` says it is loading.
//
// `hasImage`: the product has a photo (the theme's placeholder counts), the one thing a skeleton cannot know when
// the product is not loaded yet: it is assumed, as nearly every product has one. `description`: the same for the
// description, unless the theme hides it.
const GROUPS = [{ rows: 3, open: true }, { rows: 4, open: false }, { rows: 3, open: false }]
const noop = () => {}

const Group = ({ rows, open, steps }) => (
  <GroupFrame
    id=''
    contentId=''
    name={<Skeleton inline width='9em' />}
    collapsed={steps && !open}
    onToggle={noop}
    disabled
    doc={{ attrs: {} }}
    step={steps ? { state: 'optional', summary: <Skeleton inline width='4em' /> } : undefined}
  >
    <RadioGroup value='' aria-label='' render={<WrapperSubOption />}>
      {Array.from({ length: rows }, (_, index) => <Choice key={index} value={String(index)} title={<Skeleton inline width='45%' />} />)}
    </RadioGroup>
  </GroupFrame>
)

// The option navigation: the tabs of card and showcase, the chips of sheet (card shows its tabs once the options pass the
// window's fold, which the skeleton's always do); steps
// has none: its groups are the accordion), one placeholder for each group. It does not stick.
const Navigation = ({ tabs, showcase }) => {
  const theme = useTheme()
  const slot = themeSlot(theme, 'product_modal', 'navigation')
  const size = ['sm', 'md', 'lg'].includes(slot?.size) ? slot.size : 'md'
  return (
    <ProductNavigation $tabs={tabs} $showcase={showcase} data-doc-section='product-skeleton-navigation'>
      <NavigationTrack>
        <NavigationViewport>
          {tabs
            ? (
              <Tabs group='product_modal' {...slotTabsOptions(theme, 'product_modal', 'navigation', { size: 'md' })} variant='underline' layout='line' value='0'>
                <TabsList inset='lg'>
                  {GROUPS.map((_, index) => <TabsTrigger key={index} value={String(index)} tabIndex={-1}><Skeleton inline width='4em' /></TabsTrigger>)}
                </TabsList>
              </Tabs>
              )
            : (
              <NavigationChips>
                {GROUPS.map((_, index) => <Chip key={index} type='button' size={size} tabIndex={-1}><Skeleton inline width='4em' /></Chip>)}
              </NavigationChips>
              )}
        </NavigationViewport>
      </NavigationTrack>
    </ProductNavigation>
  )
}

const Photo = ({ twoColumns, photoFirst, fullHeight }) => (
  <WrapperImage $twoColumns={twoColumns} $photoFirst={photoFirst} data-doc-section='product-skeleton-image' data-band-free=''>
    <SwiperWrapper $twoColumns={twoColumns} $fullHeight={fullHeight} $photoFirst={photoFirst}>
      <div className='swiper mySwiper2'>
        <PhotoFill><Skeleton /></PhotoFill>
      </div>
    </SwiperWrapper>
  </WrapperImage>
)

const ActionBar = ({ twoColumns, showcase }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const { shape: _shape, ...addOptions } = slotButtonOptions(theme, 'product_modal', 'add', { size: 'lg' })
  return (
    <ProductActions data-doc-section='product-skeleton-actions' center $twoColumns={twoColumns} $showcase={showcase && twoColumns} $row>
      <div className='price-amount-block'>
        <div className='quantity-control'>
          <Ghost>
            <div className='ghost-box'><Stepper size={slotSize(theme, 'product_modal', 'quantity', 'lg')} value={1} decrementDisabled incrementDisabled /></div>
            <Skeleton containerClassName='ghost-fill' />
          </Ghost>
        </div>
      </div>
      <AddAction $priced={!themeHidden(theme, 'product.add_price')}>
        <Ghost>
          <div className='ghost-box'><BaseButton {...addOptions} cta fullWidth disabled tabIndex={-1}>{t('ADD_TO_CART', 'Add to cart')}</BaseButton></div>
          <Skeleton containerClassName='ghost-fill' />
        </Ghost>
      </AddAction>
    </ProductActions>
  )
}

/**
 * What the form draws while the product loads, inside the form's own container (`ProductForm`, which has the
 * `ProductContainer`) or alone, inside the window (`ProductSkeleton`).
 */
export const ProductSkeletonContent = ({ hasImage = true, description = true }) => {
  const theme = useTheme()
  const layout = productModalLayout(theme)
  const steps = layout === 'steps'
  const showcase = layout === 'showcase'
  const photoFirst = showcase || layout === 'card'
  const twoColumns = hasImage && (showcase || layout === 'sheet')
  const hideDescription = themeHidden(theme, 'product.description')
  const hideNavigation = !themeVisible(theme, 'product.navigation')
  return (
    <SkeletonFrame aria-busy='true' aria-hidden='true' inert='' data-doc-section='product-skeleton' data-doc-layout={layout}>
      {hasImage && <Photo twoColumns={twoColumns} photoFirst={photoFirst} fullHeight={showcase} />}
      <ProductMain $twoColumns={twoColumns} $showcase={showcase} data-doc-section='product-skeleton-main'>
        <ProductInfo noImage={!hasImage} $steps={steps}>
          <ProductFormTitle data-doc-section='product-skeleton-details' $closeRoom={twoColumns} $photoFirst={photoFirst}>
            <ProductNameRow>
              <TitleWrapper>
                <ProductName as='div'><Skeleton inline width='12em' /></ProductName>
              </TitleWrapper>
            </ProductNameRow>
            {description && !hideDescription && <ProductDescription as='div'><Skeleton count={2} /></ProductDescription>}
            <Properties>
              <PriceContent><p><Skeleton inline width='4em' /></p></PriceContent>
            </Properties>
          </ProductFormTitle>
          <Divider />
          <ProductEdition>
            {!steps && !hideNavigation && <Navigation tabs={layout !== 'sheet'} showcase={showcase && twoColumns} />}
            <div data-doc-section='product-skeleton-options'>
              {GROUPS.map((group, index) => <Group key={index} {...group} steps={steps} />)}
            </div>
          </ProductEdition>
        </ProductInfo>
        <ActionBar twoColumns={twoColumns} showcase={showcase} />
      </ProductMain>
    </SkeletonFrame>
  )
}

/** The window's content while a product that is not known yet (a link opens it) loads. */
export const ProductSkeleton = (props) => {
  const theme = useTheme()
  const layout = productModalLayout(theme)
  const twoColumns = layout === 'showcase' || layout === 'sheet'
  return (
    <ProductContainer data-doc-layout={layout} className='product-container' $twoColumns={twoColumns} $showcase={layout === 'showcase'} $steps={layout === 'steps'}>
      <ProductSkeletonContent {...props} />
    </ProductContainer>
  )
}
