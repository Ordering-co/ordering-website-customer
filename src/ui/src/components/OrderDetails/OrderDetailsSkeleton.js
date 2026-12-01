import React from 'react'
import styled, { css, useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'

import { useConfig } from '~components/contexts/ConfigContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { Button } from '~ui/src/design-system/components/Button'
import { ORDER_DETAILS } from '~/utils/orderTheme'
import { slotButtonOptions } from '~/utils/themeGroups'
import { themeColor } from '~/utils/themeColors'
import { getThemeCss } from '~/utils/themeCss'
import { themeIconSize, themeRadius, themeSize, themeSpace, themeValue } from '~/utils/themeTokens'
import { themeVisible } from '~/utils/themeVisibility'
import { ORDER_TEMPLATE_CLASSIC, ORDER_TEMPLATE_LIVE } from './orderDetailsTemplate'
import {
  ActionRow,
  Caption,
  Columns,
  DESIGN_WIDE,
  DesignCard,
  DesignPage,
  DetailList,
  DetailRow,
  EstimateWrap,
  BigTime,
  FoldRow,
  LiveMap,
  LivePage,
  MapBox,
  NextBox,
  NextLine,
  ReceiptBody,
  Segment,
  Segments,
  SectionTitle,
  Sheet,
  SheetTime,
  StatusBand,
  StatusMark,
  StatusSub,
  StatusText,
  StatusTitle,
  Stack,
  TimeCard,
  TimeMeaning,
  Timeline,
  TimelineDot,
  TimelineRow,
  TimelineStep
} from './designStyles'
import {
  DirectionButtonWrapper,
  Divider,
  OrderInfo,
  OrderPageTitle,
  OrderProducts,
  TitleContainer,
  WrapperContainer,
  WrapperLeftContainer,
  WrapperRightContainer
} from './styles'

/* The loading skeleton of the order's page. RULE : it is the SAME structure as the design that is selected
   (components.order_details.base.template), built with the same styled pieces as the content (the status band and the two
   columns of `receipt`, the map and the sheet of `live`, the title and the cards of `classic`), so what the page paints
   when the order arrives is in the place the skeleton had it. The order is not known yet, so the skeleton draws what an
   order in progress has (its status, the time, the steps, the actions, who ordered and the receipt) and the map only
   when the site has one and the theme shows it. A control keeps the real one's box (a Button) and only its content is a
   placeholder; every placeholder takes the line height of the text it stands for. Nothing in it can be focused. */
const GhostStyle = css`
  pointer-events: none;
  .react-loading-skeleton {
    line-height: inherit;
  }
`
const GhostPage = styled(DesignPage)`${GhostStyle}`
const GhostLive = styled(LivePage)`${GhostStyle}`
const GhostClassic = styled(WrapperContainer)`
  ${GhostStyle}
  /* the map's card is a flex row: its placeholder takes it whole */
  .ghost-map { flex: 1; }
`

/* the band is neutral while it loads: the status' color (in progress, ready, canceled) is not known yet */
const GhostBand = styled(StatusBand)`
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
`
const Mark = styled(StatusMark)`
  background: transparent;
  padding: 0;
`
// the box of the product row of the receipt: its photo, its name and its price
const ProductGhost = styled.div`
  display: grid;
  /* the photo is the cart's line image (its size caps on a narrow window, as ProductItemAccordion's) */
  grid-template-columns: ${({ theme }) => `min(${getThemeCss(theme, 'cart').base.line_image_size}, ${themeSize(theme, 'lg')})`} minmax(0, 1fr) auto;
  @media (min-width: 361px) {
    grid-template-columns: ${({ theme }) => `min(${getThemeCss(theme, 'cart').base.line_image_size}, ${themeSize(theme, 'xl')})`} minmax(0, 1fr) auto;
  }
  @media (min-width: 411px) {
    grid-template-columns: ${({ theme }) => getThemeCss(theme, 'cart').base.line_image_size} minmax(0, 1fr) auto;
  }
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  align-items: start;
  .photo {
    aspect-ratio: 1;
    border-radius: ${({ theme }) => themeRadius(theme, 'md')};
    overflow: hidden;
    line-height: 1;
  }
  .photo .react-loading-skeleton {
    display: block;
    height: 100%;
  }
`

// the products and the bill: a space apart, as the receipt has them
const Rows = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
`
const BillRow = styled.div`
  display: flex;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`

// A control the content has (a Button of the theme) with a placeholder as its label; the label has its own width because
// a skeleton in a flex item would shrink to nothing. These designs say the name of a control (Help), so no icon-only shape
const ButtonGhost = ({ slot, fallback, width = '6em' }) => {
  const theme = useTheme()
  return (
    <Button type='button' tabIndex={-1} {...(slot ? { ...slotButtonOptions(theme, ORDER_DETAILS, slot, fallback), shape: undefined } : fallback)}>
      <span style={{ display: 'block', width }}><Skeleton /></span>
    </Button>
  )
}
const HELP = { slot: 'help', fallback: { color: 'neutral', appearance: 'outline', size: 'md' } }
const ACTION = { fallback: { color: 'neutral', appearance: 'outline', size: 'md' } }
// the store's actions (go to store, message, call) and Help, each as wide as its name and icon
const StoreActions = ({ help = true }) => (
  <>
    <ButtonGhost {...ACTION} width='7em' />
    <ButtonGhost {...ACTION} width='10em' />
    <ButtonGhost {...ACTION} width='4em' />
    {help && <ButtonGhost {...HELP} width='4em' />}
  </>
)

const CustomerGhost = ({ rows = 5, firstLines = 1 }) => {
  const theme = useTheme()
  return (
    <DetailList>
      {[...Array(rows).keys()].map((i) => (
        <DetailRow key={i}>
          <dt><Skeleton circle width={themeIconSize(theme, 'md')} height={themeIconSize(theme, 'md')} /><Skeleton width='5em' /></dt>
          <dd>{i === 0 && firstLines > 1 ? [...Array(firstLines).keys()].map((line) => <span key={line}><Skeleton inline width='60%' /></span>) : <Skeleton inline width={i % 2 ? '45%' : '35%'} />}</dd>
        </DetailRow>
      ))}
    </DetailList>
  )
}

const ProductsGhost = ({ items = 3 }) => (
  <Rows>
    {[...Array(items).keys()].map((i) => (
      <ProductGhost key={i}>
        <div className='photo'><Skeleton /></div>
        <div><Skeleton inline width='70%' /></div>
        <div><Skeleton inline width='3.5em' /></div>
      </ProductGhost>
    ))}
    <Rows>
      <BillRow><Skeleton inline width='5em' /><Skeleton inline width='3.5em' /></BillRow>
      <BillRow><Skeleton inline width='7em' /><Skeleton inline width='3.5em' /></BillRow>
      <BillRow><Skeleton inline width='3em' /><Skeleton inline width='4em' /></BillRow>
    </Rows>
  </Rows>
)

const StepsGhost = ({ dots }) => (
  <Timeline aria-hidden='true'>
    {[...Array(4).keys()].map((i) => (
      <TimelineStep key={i} $state='todo'>
        {dots && <TimelineDot $state='todo' aria-hidden='true' />}
        <TimelineRow $state='todo'><b><Skeleton width='40%' /></b><time><Skeleton width='3em' /></time></TimelineRow>
      </TimelineStep>
    ))}
  </Timeline>
)

const SegmentsGhost = ({ labels }) => {
  const theme = useTheme()
  const size = themeValue(theme, ORDER_DETAILS, 'base.progress_size')
  return (
    <Segments aria-hidden='true'>
      {[...Array(4).keys()].map((i) => (
        <Segment key={i} $state='todo' $size={size}>
          {labels && <Caption as='span'><Skeleton inline width='70%' /></Caption>}
        </Segment>
      ))}
    </Segments>
  )
}

// whether the page will have a map: the site has a key or a token and the theme shows it (the order's place comes later)
const useMapExpected = (isVisible) => {
  const [{ configs }] = useConfig()
  const alternative = configs?.use_alternative_to_google_maps?.value === '1'
  const hasSource = (!alternative && !!configs?.google_maps_api_key?.value) || !!configs?.map_box_token?.value
  return isVisible('map') && hasSource
}

// the title of a status wraps on a phone: two lines of placeholder there
const useTitleLines = () => (useWindowSize().width < DESIGN_WIDE ? 2 : 1)
// the pickup address says the store's name and its address, which wraps on a phone
const useAddressLines = () => (useWindowSize().width < DESIGN_WIDE ? 3 : 2)

const ReceiptSkeleton = ({ map }) => {
  const theme = useTheme()
  const titleLines = useTitleLines()
  return (
    <GhostPage data-doc-section='order-details-receipt' data-skeleton='' aria-busy='true'>
      <GhostBand data-doc-section='order-status'>
        <StatusText>
          <Mark><Skeleton circle width='100%' height='100%' /></Mark>
          <Caption><Skeleton inline width='9em' /></Caption>
          <StatusTitle><Skeleton count={titleLines} width='80%' /></StatusTitle>
          <StatusSub><Skeleton inline width='55%' /></StatusSub>
          <StatusSub><Skeleton inline width='40%' /></StatusSub>
        </StatusText>
        <TimeCard>
          <EstimateWrap>
            <BigTime><Skeleton width='3.5em' /></BigTime>
            <Skeleton width='5em' />
          </EstimateWrap>
          <TimeMeaning><strong><Skeleton width='9em' /></strong><Skeleton width='4em' /></TimeMeaning>
        </TimeCard>
      </GhostBand>

      <Columns>
        <Stack>
          <DesignCard>
            <SectionTitle><Skeleton width='45%' /></SectionTitle>
            <StepsGhost dots />
            <NextBox><Skeleton inline /></NextBox>
          </DesignCard>
          <DesignCard>
            <SectionTitle><Skeleton width='40%' /></SectionTitle>
            <Stack>
              {map && <Skeleton height={themeValue(theme, ORDER_DETAILS, 'base.map_height')} />}
              <Caption as='div'><Skeleton count={2} width='70%' /></Caption>
              <ActionRow><ButtonGhost slot='directions' fallback={{ color: 'primary', appearance: 'outline', size: 'md' }} width='8em' /></ActionRow>
            </Stack>
          </DesignCard>
          <ActionRow $grid>
            <StoreActions />
          </ActionRow>
        </Stack>

        <Stack>
          <DesignCard><CustomerGhost /></DesignCard>
          <DesignCard>
            <SectionTitle><Skeleton width='50%' /></SectionTitle>
            <ReceiptBody><ProductsGhost /></ReceiptBody>
          </DesignCard>
        </Stack>
      </Columns>
    </GhostPage>
  )
}

const LiveSkeleton = ({ map }) => {
  const theme = useTheme()
  const titleLines = useTitleLines()
  const addressLines = useAddressLines()
  return (
  <GhostLive $map={map} data-doc-section='order-details-live' data-skeleton='' aria-busy='true'>
    {map && (
      <LiveMap>
        <MapBox><Skeleton height='100%' /></MapBox>
      </LiveMap>
    )}
    <Sheet $map={map} data-doc-section='order-status'>
      <div>
        <Caption><Skeleton inline width='9em' /></Caption>
        <SheetTime>
          <EstimateWrap>
            <BigTime><Skeleton width='3.5em' /></BigTime>
            <Skeleton width='5em' />
          </EstimateWrap>
          <Caption as='span'><Skeleton inline width='8em' /></Caption>
        </SheetTime>
        <StatusTitle><Skeleton count={titleLines} width='85%' /></StatusTitle>
        <StatusSub><Skeleton inline width='55%' /></StatusSub>
      </div>
      <NextLine><Skeleton inline width='40%' /></NextLine>
      <SegmentsGhost />
      <NextLine><Skeleton inline width='60%' /></NextLine>
      {themeVisible(theme, 'confirmation.order.directions') && (
        <ActionRow><ButtonGhost slot='directions' fallback={{ color: 'primary', appearance: 'outline', size: 'md' }} width='8em' /></ActionRow>
      )}
      <CustomerGhost rows={6} firstLines={addressLines} />
      <FoldRow><Skeleton /></FoldRow>
      <ActionRow>
        <StoreActions />
      </ActionRow>
    </Sheet>
  </GhostLive>
  )
}

const ClassicSkeleton = ({ sections, map }) => {
  const theme = useTheme()
  const addressLines = useAddressLines()
  const titleLines = useTitleLines()
  const parts = {
    status: () => (
      <OrderInfo>
        <div className='order-progress'>
          <span style={{ flex: 1, minWidth: 0 }}><Skeleton count={titleLines} width='70%' /></span>
          <ButtonGhost {...HELP} />
        </div>
        <p className='order-sub'><Skeleton inline width='55%' /></p>
        <p className='order-sub'><Skeleton inline width='35%' /></p>
        <SegmentsGhost labels />
        <TitleContainer>
          <div className='time-container'><Skeleton width='4em' /></div>
          <div className='delivery-container'><p className='types'><Skeleton inline width='9em' /></p></div>
          <ActionRow>
            <StoreActions help={false} />
          </ActionRow>
        </TitleContainer>
        <NextBox className='order-sub'><Skeleton inline /></NextBox>
      </OrderInfo>
    ),
    map: () => (
      <WrapperLeftContainer>
        {map && <div className='map-container'><Skeleton height={themeValue(theme, ORDER_DETAILS, 'base.map_height')} containerClassName='ghost-map' /></div>}
        {themeVisible(theme, 'confirmation.order.directions') && (
          <DirectionButtonWrapper><ButtonGhost slot='directions' fallback={{ color: 'primary', appearance: 'outline', size: 'md' }} width='8em' /></DirectionButtonWrapper>
        )}
      </WrapperLeftContainer>
    ),
    summary: () => (
      <WrapperRightContainer data-doc-section='order-details-summary'>
        <OrderProducts>
          <div><Skeleton width='30%' /><Skeleton width='25%' height='1.6em' /></div>
          <Divider />
          <ProductsGhost />
          <CustomerGhost rows={6} firstLines={addressLines} />
        </OrderProducts>
      </WrapperRightContainer>
    )
  }
  return (
    <GhostClassic data-doc-section='order-details-active' data-skeleton='' aria-busy='true'>
      <OrderPageTitle><Skeleton width='8em' /></OrderPageTitle>
      {sections.filter((section) => section.group === 'active' && section.visible && parts[section.key]).map(({ key }) => <React.Fragment key={key}>{parts[key]()}</React.Fragment>)}
    </GhostClassic>
  )
}

/** The order page while its order loads, in the design `template` (`receipt`, `classic` or `live`). */
export const OrderDetailsSkeleton = ({ template }) => {
  const { sections, isVisible } = usePageSections('order_details')
  const map = useMapExpected(isVisible)
  return (
    template === ORDER_TEMPLATE_LIVE
      ? <LiveSkeleton map={map} />
      : template === ORDER_TEMPLATE_CLASSIC
        ? <ClassicSkeleton sections={sections} map={map} />
        : <ReceiptSkeleton map={map} />
  )
}
