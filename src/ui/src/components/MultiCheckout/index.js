import React, { useState, useEffect, useMemo } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import parsePhoneNumber from 'libphonenumber-js'
import {
  Container,
  WrapperLeftContainer,
  WrapperLeftContent,
  WrapperRightContainer,
  UserDetailsContainer,
  WrapperUserDetails,
  CartContainer,
  CartHeader,
  DriverTipDivider,
  MultiCartPriceContainer,
  PaymentMethodContainer,
  WrapperPlaceOrderButton,
  WarningText,
  DriverTipContainer,
  CouponContainer,
  AuthButtonList,
  AuthButtonSlot,
  WarningMessage,
  BackAction,
  SectionDivider,
  MobileWrapperPlaceOrderButton,
  CheckoutBottomRoom
} from './styles'

import { MultiCheckout as MultiCheckoutController } from '~components/components/MultiCheckout'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { useCustomer } from '~components/contexts/CustomerContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { isWalletEnabled as isWalletConfigEnabled } from '~components/utils/configHelpers'
import { useSession } from '~components/contexts/SessionContext'
import { normalizeCartUuid } from '~components/utils/normalizeCartUuid'
import { useOrder } from '~components/contexts/OrderContext'
import { useToast, ToastType } from '~components/contexts/ToastContext'

import { DriverTips } from '~ui/src/components/DriverTips'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon as BaseIcon } from '~ui/src/design-system/components/Icon'
import { Cart } from '~ui/src/components/Cart'
import { Alert } from '~ui/src/components/Confirm'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { SignUpForm } from '~ui/src/components/SignUpForm'
import { LoginForm } from '~ui/src/components/LoginForm'
import { useAuthEntry } from '~ui/src/components/AuthPage/authAccess'
import { AUTH_WINDOW_WIDTH } from '~ui/src/components/LoginForm/authWindow'
import { UserDetails } from '~ui/src/components/UserDetails'
import { AddressDetails } from '~ui/src/components/AddressDetails'
import { MultiCartsPaymethodsAndWallets } from '~ui/src/components/MultiCartsPaymethodsAndWallets'
import { CouponControl } from '~ui/src/components/CouponControl'
import { CheckoutStudentDetails } from '~ui/src/components/CheckoutStudentDetails'
import { doesAnySchoolCartNeedStudent, isSchoolCart } from '~ui/src/components/CheckoutStudentDetails/schoolCartStudent'
import { generalUtilities } from '~ui/utils'
import { useBusinessVerticals } from '~ui/hooks/useBusinessVerticals'
import { useGuestCheckoutPermission } from '~ui/hooks/useGuestCheckoutPermission'
import { themeColor } from '~/utils/themeColors'
import { entityLogo } from '~/utils/siteBranding'
import { themeHidden, themeVisible } from '~/utils/themeVisibility'
import { driverTipAppliesToOrderType, isCheckoutFieldEnabled, isCheckoutFieldRequired, isCustomerDetailRequirement, normalizeCheckoutFieldsState } from '~ui/src/utils/checkoutFields'
import { usePageSections } from '~ui/hooks/usePageSections'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { sectionItems, CHECKOUT_COLUMNS_MIN } from '~ui/src/components/Checkout/checkoutTheme'
import { checkoutTemplate, CHECKOUT_TEMPLATE_SINGLE_PAGE } from '~ui/src/components/Checkout/checkoutTemplate'
import { ContextTime, WillAskFor, MomentDialog, MissingList, labelWithAmount, ORDER_TYPE_LABELS, formatCustomerPhone, savedCustomerPhone, usePlaceOrderBarRoom } from '~ui/src/components/Checkout/checkoutParts'
import { StoreStrip } from '~ui/src/components/Checkout/styles'
import { orderCustomerInfo } from '~ui/src/components/OrderDetails/customerInfo'
import { orderContextVisible } from '~ui/src/components/Header/orderContextPlacement'
import { BOTTOM_NAV_DOCKED } from '~ui/src/components/NavigationBar/styles'
import { slotButtonOptions } from '~/utils/themeGroups'
import { isPreorderAvailable } from '~/utils/preorder'
import { guestContact } from '~/utils/guestContact'
import { cardZipcodeMissing, checkoutFieldsStatus, multiCheckoutField } from '~/utils/multiCheckoutFields'

const mapConfigs = {
  mapZoom: 16,
  mapSize: {
    width: 640,
    height: 190
  }
}

// The place order's slot of the width (its size, color and appearance; never an icon shape)
const placeOrderOptions = (theme, width) => {
  const { shape, ...options } = slotButtonOptions(theme, 'checkout', width < 576 ? 'place_order_mobile' : 'place_order', { color: 'primary', size: 'md' })
  return options
}

// the sections of the details column that head it, not separated by dividers
const MULTI_CHECKOUT_HEAD_SECTIONS = ['back', 'title']
const disabledStatusses = ['payment_incomplete', 'succeeded']

const MultiCheckoutUI = (props) => {
  const {
    placing,
    isCustomerMode,
    openCarts,
    loyaltyPlansState,
    handleGroupPlaceOrder,
    paymethodSelected,
    handleSelectPaymethod,
    handleSelectWallet,
    handlePaymethodDataChange,
    onRedirectPage,
    cartGroup,
    cartUuid,
    totalCartsFee,
    walletState,
    handleSearchRedirect,
    checkoutFieldsState: apiCheckoutFieldsState,
    actionsBeforePlace,
    getMultiCart,
    retryCheckoutFields
  } = props
  // An order type's field left unset takes the project's
  const checkoutFieldsState = useMemo(() => normalizeCheckoutFieldsState(apiCheckoutFieldsState), [apiCheckoutFieldsState])
  // the order types' fields are the rules of the order. While they load, or after a failed read,
  // nothing is placed (a failed read asks again): an unknown rule is not "no rule"
  const { pending: fieldsPending, failed: fieldsFailed, ready: fieldsReady } = checkoutFieldsStatus(apiCheckoutFieldsState)

  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const [{ parsePrice, parseDate, preorderDateFormat, timeFormat }] = useUtils()
  const [customerState] = useCustomer()
  const [{ user, loading: userLoading }, { login }] = useSession()
  const [orderState] = useOrder()
  const theme = useTheme()
  const { guestCheckoutAllowed, guestOrderBlocked, canUseGuestCheckout, canPlaceOrder } = useGuestCheckoutPermission({
    configs,
    orderType: orderState?.options?.type,
    user
  })
  const history = useHistory()
  const [, { showToast }] = useToast()
  // the sections of /multi-checkout, ordered and hidden by the theme (pages.multi_checkout)
  const { sections, isVisible: isSectionVisible } = usePageSections('multi_checkout')
  // the note under the total
  const showDescription = themeVisible(theme, 'multi_checkout.description')
  const windowSize = useWindowSize()
  const hideDriverTipsSubtitle = !themeVisible(theme, 'checkout.driver_tips.subtitle')
  const { walletName } = generalUtilities()
  const [cardList, setCardList] = useState([])
  const [userErrors, setUserErrors] = useState([])
  const [isUserDetailsEdit, setIsUserDetailsEdit] = useState(null)
  const [requiredFields, setRequiredFields] = useState([])
  const [isSuccess, setIsSuccess] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [allowedGuest, setAllowedGuest] = useState(false)
  const [openModal, setOpenModal] = useState({ login: false, signup: false, isGuest: false })
  // sign in and sign up go to the access page when the theme uses it, and come back to this very URL
  const { openAuth } = useAuthEntry()
  const openAuthWindow = (page) => { if (!openAuth(page)) setOpenModal({ ...openModal, [page === 'signup' ? 'signup' : 'login']: true }) }
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [productLoading, setProductLoading] = useState(false)
  // the one page design (components.checkout.base.template): the time of the order read in the page with its Change,
  // who the order is for as it is typed, a block per store in the summary and, on a phone, the button in a fixed bar
  const isSinglePage = checkoutTemplate(theme) === CHECKOUT_TEMPLATE_SINGLE_PAGE
  const [momentOpen, setMomentOpen] = useState(false)
  const [customerFormOpen, setCustomerFormOpen] = useState(false)
  const [liveCustomer, setLiveCustomer] = useState(null)
  const [assignedStudents, setAssignedStudents] = useState({})
  const businessVerticals = useBusinessVerticals(openCarts.map((cart) => cart?.business_id))

  useEffect(() => {
    if (!guestCheckoutAllowed) setAllowedGuest(false)
  }, [guestCheckoutAllowed])

  const studentCarts = openCarts.map((cart) => {
    const contextCart = orderState?.carts?.[`businessId:${cart?.business_id}`]
    return {
      ...cart,
      business: {
        ...cart?.business,
        vertical: cart?.business?.vertical ?? contextCart?.business?.vertical ?? businessVerticals[String(cart?.business_id)],
        slug: cart?.business?.slug ?? contextCart?.business?.slug
      },
      student_id: cart?.student_id ?? contextCart?.student_id ?? null,
      student: cart?.student ?? contextCart?.student
    }
  })
  const studentCartByUuid = Object.fromEntries(studentCarts.map((cart) => [cart.uuid, cart]))
  const schoolNeedsStudent = doesAnySchoolCartNeedStudent(studentCarts, assignedStudents)
  const handleStudentAssigned = (cartUuid, studentId) => {
    setAssignedStudents((prev) => ({ ...prev, [cartUuid]: studentId }))
  }

  const walletCarts = (Object.values(orderState?.carts)?.filter(cart => cart?.products && cart?.products?.length && cart?.status !== 2 && cart?.valid_schedule && cart?.valid_products && cart?.valid_address && cart?.valid_maximum && cart?.valid_minimum && cart?.wallets?.length > 0) || null) || []
  const isDisablePlaceOrderButton = cartGroup?.loading ||
    guestOrderBlocked ||
    schoolNeedsStudent ||
    (!(paymethodSelected?.paymethod_id || paymethodSelected?.wallet_id) && cartGroup?.result?.balance > 0) ||
    (paymethodSelected?.paymethod?.gateway === 'stripe' && !paymethodSelected?.paymethod_data) ||
    (paymethodSelected?.gateway === 'stripe' && cardList?.cards?.length === 0) ||
    walletCarts.length > 0

  const orderType = orderState?.options?.type
  const momentLabel = orderState?.options?.moment
    ? parseDate(orderState.options.moment, { outputFormat: `${preorderDateFormat} ${timeFormat}` })
    : t('ASAP_ABBREVIATION', 'ASAP')
  const typeLabel = ORDER_TYPE_LABELS[orderType] ? t(ORDER_TYPE_LABELS[orderType][0], ORDER_TYPE_LABELS[orderType][1]) : ''
  const momentCanChange = isPreorderAvailable({ configs, orderType }) && orderContextVisible(theme, orderType).moment
  // who the order is for: what is being typed in the open form, else what is saved
  const savedCustomer = isCustomerMode ? customerState.user : user
  const typingCustomer = customerFormOpen && liveCustomer
  const customerName = orderCustomerInfo({ customer: typingCustomer ? liveCustomer : savedCustomer }).name
  const customerPhone = typingCustomer ? formatCustomerPhone(liveCustomer.phone) : savedCustomerPhone(savedCustomer)
  // the button in a bar fixed at the bottom while the summary is not a column of its own
  const showBar = isSinglePage && windowSize.width < CHECKOUT_COLUMNS_MIN && openCarts.length > 0 && !disabledStatusses.includes(cartGroup?.result?.status)
  const [barRef, barRoom] = usePlaceOrderBarRoom(showBar, theme)

  const notFields = ['coupon', 'driver_tip', 'mobile_phone', 'address', 'zipcode', 'address_notes', 'comments']
  const isMultiDriverTips = configs?.checkout_multi_business_enabled?.value === '1'
  const driverTipsOptions = typeof configs?.driver_tip_options?.value === 'string'
    ? JSON.parse(configs?.driver_tip_options?.value) || []
    : configs?.driver_tip_options?.value || []

  const totalCartsPrice = cartGroup?.result?.balance
  const methodsPay = ['global_google_pay', 'global_apple_pay']
  const creditPointGeneralPlan = loyaltyPlansState?.result?.find((loyal) => loyal.type === 'credit_point')
  const loyalBusinessAvailable = creditPointGeneralPlan?.businesses?.filter((b) => b.accumulates) ?? []
  const isWalletEnabled = configs?.cash_wallet?.value && isWalletConfigEnabled(configs)
  const checkoutFields = useMemo(() => checkoutFieldsState?.fields?.filter(field => field.order_type_id === orderState?.options?.type), [checkoutFieldsState, orderState?.options])

  // coupon and tip come from the order type's fields, as in the
  // checkout: an account reads `required`, a guest `required_with_guest`
  const isGuestUser = !!user?.guest_id
  // multiCheckoutField: the fields this page asks (not the comments: it has no such field)
  const couponField = multiCheckoutField(checkoutFields, orderState?.options?.type, 'coupon')
  const driverTipField = multiCheckoutField(checkoutFields, orderState?.options?.type, 'driver_tip')
  const zipcodeField = multiCheckoutField(checkoutFields, orderState?.options?.type, 'zipcode')
  const groupCartsOpen = openCarts.every(cart => cart.business_id && cart.status !== 2)
  const cartOffers = (cart) => cart?.offers ?? orderState?.carts?.[`businessId:${cart?.business_id}`]?.offers
  const cartTip = (cart) => Number(cart?.driver_tip ?? orderState?.carts?.[`businessId:${cart?.business_id}`]?.driver_tip ?? 0)
  const couponShown = isCheckoutFieldEnabled(couponField) && groupCartsOpen
  const couponRequired = couponShown && isCheckoutFieldRequired(couponField, isGuestUser)
  const couponStyleGroup = configs?.multi_business_checkout_coupon_input_style?.value === 'group'
  // required while no store of the group has a coupon applied (a coupon is
  // usually one store's, so every store is not asked for one). The input is the
  // group section's or the carts' own, which the theme can hide
  // (visibility.cart.discount_coupon): a required coupon whose carts' input is
  // hidden is shown in the group section (forced visible), so it can be filled
  const couponInGroup = couponShown && (couponStyleGroup || (couponRequired && themeHidden(theme, 'cart.discount_coupon')))
  const couponMissing = couponRequired && openCarts.every(cart => !cartOffers(cart)?.some(offer => offer?.type === 2))
  // the card chosen has no zipcode and the order type requires it
  const zipcodeMissing = cardZipcodeMissing({ field: zipcodeField, isGuest: isGuestUser, paymethodSelected })
  // the order types that take a tip are the checkout's (one rule, driverTipAppliesToOrderType)
  const driverTipsApply = isMultiDriverTips && driverTipAppliesToOrderType(orderState?.options?.type, configs)
  const driverTipsShown = driverTipsApply && isCheckoutFieldEnabled(driverTipField) && groupCartsOpen && driverTipsOptions.length > 0
  const driverTipRequired = driverTipsShown && isCheckoutFieldRequired(driverTipField, isGuestUser)
  const driverTipMissing = driverTipRequired && openCarts.reduce((sum, cart) => sum + cartTip(cart), 0) <= 0

  // a required coupon, tip or card zipcode stops the order, as in the checkout:
  // the page scrolls to the missing field (its warning is under the order)
  const focusMissingField = () => {
    const selector = driverTipMissing
      ? '[data-doc-section="multi-checkout-driver-tips"]'
      : couponMissing
        ? (couponInGroup ? '[data-doc-section="multi-checkout-coupon"]' : '[data-doc-section="multi-checkout-order-summary"]')
        : zipcodeMissing
          ? '[data-doc-section="multi-checkout-payment"]'
          : null
    if (!selector) return false
    const el = document.querySelector(selector)
    el?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    el?.querySelector?.('input, select, textarea, button, [tabindex]')?.focus?.()
    return true
  }

  const hexTest = /[0-9A-Fa-f]{6}/g
  const primaryColor = themeColor(theme, 'primary').split('#')[1]
  const accumulationRateBusiness = (businessId) => {
    const value = loyalBusinessAvailable?.find((loyal) => loyal.business_id === businessId)?.accumulation_rate ?? 0
    return value || (creditPointGeneralPlan?.accumulation_rate ?? 0)
  }

  const getIncludedTaxes = (cart) => {
    if (cart?.taxes === null || !cart?.taxes) {
      return cart?.business?.tax_type === 1 ? cart?.tax : 0
    } else {
      return cart?.taxes.reduce((taxIncluded, tax) => {
        return taxIncluded + (tax.type === 1 ? tax.summary?.tax : 0)
      }, 0)
    }
  }

  const clearAmount = (value) => parseFloat((Math.trunc(value * 100) / 100).toFixed(configs.format_number_decimal_length?.value ?? 2))
  const loyaltyRewardValue = openCarts.reduce((sum, cart) => sum + clearAmount((cart?.subtotal + getIncludedTaxes(cart)) * accumulationRateBusiness(cart?.business_id)), 0)

  // the rules are unknown: nothing goes out; a failed read is asked again
  const waitForFields = () => {
    if (fieldsReady) return false
    if (fieldsFailed) retryCheckoutFields?.()
    return true
  }

  const handlePlaceOrder = () => {
    if (waitForFields()) return
    if (!canPlaceOrder()) return
    if (schoolNeedsStudent) return
    if (!user && !canUseGuestCheckout()) {
      if (openAuth('signup')) return
      setOpenModal({ ...openModal, signup: true, isGuest: false })
      return
    }

    if ((!userErrors.length && !requiredFields?.length) || (requiredFields?.length === 1 && isCustomerMode && requiredFields?.includes('email'))) {
      if (focusMissingField()) return
      handleGroupPlaceOrder && handleGroupPlaceOrder(actionsBeforePlace)
      return
    }
    if (requiredFields?.length) {
      setIsOpen(true)
      return
    }
    setAlertState({
      open: true,
      content: Object.values(userErrors).map(error => error)
    })
    setIsUserDetailsEdit(true)
  }

  const handlePlaceOrderAsGuest = () => {
    if (waitForFields()) {
      // the dialog would stay open with no word; closed, the page's notice ("Try again" / "Loading") shows
      setIsOpen(false)
      return
    }
    if (!canPlaceOrder(true)) return
    if (schoolNeedsStudent) return
    setIsOpen(false)
    if (focusMissingField()) return
    handleGroupPlaceOrder && handleGroupPlaceOrder(actionsBeforePlace)
  }

  const closeAlert = () => {
    setAlertState({
      open: false,
      content: []
    })
    setIsUserDetailsEdit(false)
  }

  const checkGuestValidationFields = () => {
    const userSelected = isCustomerMode ? customerState.user : user
    // a guest's email and phone are saved as guest_email / guest_cellphone, as in the checkout
    const contact = guestContact(userSelected)
    const _requiredFields = checkoutFieldsState?.fields
      .filter((field) => (field?.order_type_id === orderState?.options?.type) && field?.enabled && field?.required_with_guest &&
        isCustomerDetailRequirement(field?.validation_field?.code) &&
        !notFields.includes(field?.validation_field?.code) &&
        userSelected && !(field?.validation_field?.code === 'email' ? contact.email : userSelected[field?.validation_field?.code]))
    const requiredFieldsCode = _requiredFields.map((item) => item?.validation_field?.code)
    const guestCheckoutCellPhone = checkoutFieldsState?.fields?.find((field) => field.order_type_id === orderState?.options?.type && field?.validation_field?.code === 'mobile_phone')
    if (
      userSelected &&
      !contact.cellphone &&
      ((guestCheckoutCellPhone?.enabled &&
        guestCheckoutCellPhone?.required_with_guest) ||
        configs?.verification_phone_required?.value === '1')
    ) {
      requiredFieldsCode.push('cellphone')
    }
    setRequiredFields(requiredFieldsCode)
  }

  const checkValidationFields = () => {
    setUserErrors([])
    const errors = []
    const userSelected = isCustomerMode ? customerState.user : user
    const _requiredFields = []
    Object.values(checkoutFieldsState?.fields).map(field => {
      if (orderState.options?.type === field?.order_type_id &&
        field?.enabled &&
        field?.required &&
        !notFields.includes(field?.validation_field?.code)
      ) {
        if (userSelected && !userSelected[field?.validation_field?.code]) {
          _requiredFields.push(field?.validation_field?.code)
        }
      }
    })
    const mobilePhoneField = Object.values(checkoutFieldsState?.fields)?.find(field => field?.order_type_id === orderState?.options?.type && field?.validation_field?.code === 'mobile_phone')
    if (
      userSelected &&
      !userSelected?.cellphone &&
      ((mobilePhoneField?.enabled &&
        mobilePhoneField?.required) ||
        configs?.verification_phone_required?.value === '1')
    ) {
      _requiredFields.push('cellphone')
    }
    setRequiredFields(_requiredFields)
    if (userSelected && userSelected?.cellphone) {
      if (userSelected?.country_phone_code) {
        let phone = null
        phone = `+${userSelected?.country_phone_code}${userSelected?.cellphone.replace(`+${userSelected?.country_phone_code}`, '')}`
        const phoneNumber = parsePhoneNumber(phone)
        if (!phoneNumber?.isValid()) {
          errors.push(t('VALIDATION_ERROR_MOBILE_PHONE_INVALID', 'The field Phone number is invalid.'))
        }
      } else {
        errors.push(t('INVALID_ERROR_COUNTRY_CODE_PHONE_NUMBER', 'The country code of the phone number is invalid'))
      }
    }

    setUserErrors(errors)
  }

  const handleSuccessSignup = (user) => {
    login({
      user,
      token: user?.session?.access_token
    })
    openModal?.isGuest && handlePlaceOrderAsGuest()
    setOpenModal({ ...openModal, signup: false, isGuest: false })
  }

  const handleSuccessLogin = (user) => {
    if (user) setOpenModal({ ...openModal, login: false })
  }

  useEffect(() => {
    if (checkoutFieldsState?.loading || customerState.loading || userLoading) return
    if (user?.guest_id) {
      checkGuestValidationFields()
    } else {
      checkValidationFields()
    }
  }, [checkoutFieldsState, user, customerState, orderState?.options?.type])

  const singleCartUuid = openCarts.length === 1 ? normalizeCartUuid(openCarts[0]?.uuid) : null
  const invalidSingleCart = openCarts.length === 1 && !singleCartUuid

  useEffect(() => {
    if (openCarts.length || cartGroup.loading) {
      if (singleCartUuid) {
        onRedirectPage?.({
          page: 'checkout',
          params: { cartUuid: singleCartUuid }
        })
      }
      return
    }
    if (cartGroup?.result?.status !== 'completed') {
      onRedirectPage && onRedirectPage({ page: 'search' })
    }
  }, [openCarts, cartGroup, singleCartUuid])

  const contextDriverTips = openCarts.map((cart) => Number(orderState?.carts?.[`businessId:${cart?.business_id}`]?.driver_tip ?? 0)).join('|')
  const groupDriverTips = openCarts.map((cart) => Number(cart?.driver_tip ?? 0)).join('|')

  useEffect(() => {
    if (orderState?.loading || cartGroup?.loading || !openCarts.length) return
    if (contextDriverTips !== groupDriverTips) getMultiCart && getMultiCart()
  }, [contextDriverTips, orderState?.loading])

  useEffect(() => {
    if (walletState.error) {
      showToast(ToastType.Error, t(walletState.error, walletState.error?.[0]?.replace(/_/g, ' ')))
    }
  }, [walletState.error])

  useEffect(() => {
    if (methodsPay.includes(paymethodSelected?.paymethod?.gateway) && typeof paymethodSelected?.paymethod_data === 'string') {
      const hasSource = JSON.parse(paymethodSelected?.paymethod_data)?.source_id
      // a wallet payment is sent on its own only when it arrives with the fields ready; if they were
      // pending or failed, the customer presses the button once they are. `fieldsReady` is not a dependency: a
      // later "Try again" that succeeds must not place the order by itself
      if (hasSource && fieldsReady) {
        handlePlaceOrder()
      }
    }
  }, [paymethodSelected])

  // The sections of the details column in the theme's order
  // (pages.multi_checkout, group main); the alerts of the payment go with it
  const mainSections = {
    // going back is an icon button of the theme
    back: () => (
      <BackAction>
        <Button type='button' shape='icon' color='neutral' appearance='ghost' size='md' aria-label={t('BACK', 'Back')} onClick={() => history.goBack()}>
          <BaseIcon name='arrowLeft' />
        </Button>
      </BackAction>
    ),
    title: () => (
      <h1 className='checkout-title'>{t('CHECKOUT', 'Checkout')}</h1>
    ),
    address: () => (
      <>
        <AddressDetails
          isMultiCheckout
          openCarts={openCarts}
          apiKey={configs?.google_maps_api_key?.value}
          mapConfigs={mapConfigs}
          isCustomerMode={isCustomerMode}
          primaryColor={hexTest.test(primaryColor || '') ? `0x${primaryColor}` : 'red'}
          isCartPending={cartGroup?.result?.status === 'payment_incomplete'}
        />
        {/* the one page: when the order is wanted is read here, with its Change (it is one time for every store) */}
        {isSinglePage && (
          <ContextTime
            label={momentLabel}
            onChange={momentCanChange && cartGroup?.result?.status !== 'payment_incomplete' ? () => setMomentOpen(true) : undefined}
            t={t}
          />
        )}
      </>
    ),
    customer: () => (
      <UserDetailsContainer>
        <WrapperUserDetails>
          {(user?.guest_id && (!allowedGuest || !guestCheckoutAllowed))
            ? (
              <AuthButtonList>
                <h2>{t('CUSTOMER_DETAILS', 'Customer details')}</h2>
                <AuthButtonSlot>
                  <Button color='primary' size='md' fullWidth onClick={() => openAuthWindow('signup')}>
                    {t('SIGN_UP', 'Sign up')}
                  </Button>
                </AuthButtonSlot>
                <AuthButtonSlot>
                  <Button color='primary' appearance='outline' size='md' fullWidth onClick={() => openAuthWindow('login')}>
                    {t('LOGIN', 'Login')}
                  </Button>
                </AuthButtonSlot>
                {guestCheckoutAllowed && (
                  <AuthButtonSlot>
                    <Button color='inverse' appearance='outline' size='md' fullWidth onClick={() => canUseGuestCheckout() && setAllowedGuest(true)}>
                      {t('CONTINUE_AS_GUEST', 'Continue as guest')}
                    </Button>
                  </AuthButtonSlot>
                )}
              </AuthButtonList>
              )
            : (
              <UserDetails
                isUserDetailsEdit={isUserDetailsEdit}
                useDefualtSessionManager
                useSessionUser={!isCustomerMode}
                isCustomerMode={isCustomerMode}
                userData={isCustomerMode && customerState.user}
                userId={isCustomerMode && customerState?.user?.id}
                isCheckout
                isSuccess={isSuccess}
                isOrderTypeValidationField
                requiredFields={requiredFields}
                checkoutFields={checkoutFields}
                cartStatus={cartGroup?.result?.status}
                isCheckoutSection
                setIsOpenUserData={setCustomerFormOpen}
                // (the live card is of the one page design: the others do not draw it)
                onValuesChange={isSinglePage ? setLiveCustomer : undefined}
                isCheckoutGuestStyle={!!user?.guest_id}
              />
              )}
          {isSinglePage && (customerFormOpen || customerName || customerPhone) && !(user?.guest_id && (!allowedGuest || !guestCheckoutAllowed)) && (
            <WillAskFor name={customerName} phone={customerPhone} delivery={[1, 7].includes(orderType)} t={t} />
          )}
        </WrapperUserDetails>
      </UserDetailsContainer>
    ),
    payment_methods: () => (
      <>
        {!cartGroup.loading && cartGroup?.result?.status === 'payment_incomplete' && (
          <WarningMessage $variant='info'>
            <BaseIcon name="warning" />
            <p>
              {t('CART_STATUS_PENDING_MESSAGE', 'Your order is being processed, please wait a little more. if you\'ve been waiting too long, please reload the page')}
            </p>
          </WarningMessage>
        )}
        {!cartGroup.loading && cartGroup?.result?.status === 'payment_failed' && (
          <WarningMessage $variant='danger' style={{ marginTop: 20 }}>
            <BaseIcon name="warning" />
            <p>
              {t('CART_STATUS_CANCEL_MESSAGE', 'The payment has not been successful, please try again')}
            </p>
          </WarningMessage>
        )}
        <PaymentMethodContainer data-doc-section='multi-checkout-payment' data-doc-state={paymethodSelected?.paymethod_id || paymethodSelected?.wallet_id ? 'selected' : 'unselected'}>
          <h2>{t('PAYMENT_METHODS', 'Payment Methods')}</h2>
          <MultiCartsPaymethodsAndWallets
            userId={props.userId}
            openCarts={openCarts}
            balance={cartGroup?.result?.balance}
            walletsPaymethod={cartGroup?.result?.wallets}
            paymethodSelected={paymethodSelected}
            handleSelectPaymethod={handleSelectPaymethod}
            handleSelectWallet={handleSelectWallet}
            handlePaymethodDataChange={handlePaymethodDataChange}
            cartUuid={cartUuid}
            isCustomerMode={isCustomerMode}
            cartGroup={cartGroup}
            setCardList={setCardList}
            handlePlaceOrder={handlePlaceOrder}
          />
        </PaymentMethodContainer>
      </>
    ),
    coupon: () => couponInGroup && (
        <DriverTipContainer data-doc-section='multi-checkout-coupon'>
          <h2>{t('DISCOUNT_COUPON', 'Discount coupon')}</h2>
          <CouponContainer>
            <CouponControl
              carts={openCarts}
              businessIds={openCarts.map(cart => cart.business_id)}
              price={openCarts.reduce((total, cart) => total + cart.total, 0)}
            />
          </CouponContainer>
        </DriverTipContainer>
    ),
    driver_tips: () => driverTipsShown && (
        <DriverTipContainer $driverTips data-doc-section='multi-checkout-driver-tips'>
          <h2>{t('DRIVER_TIPS', 'Driver Tips')}</h2>
          {!hideDriverTipsSubtitle && <p>{t('100%_OF_THE_TIP_YOUR_DRIVER', '100% of the tip goes to your driver')}</p>}
          <DriverTips
            isMulti
            carts={openCarts}
            businessIds={openCarts.map(cart => cart.business_id)}
            driverTipsOptions={driverTipsOptions}
            isFixedPrice={parseInt(configs?.driver_tip_type?.value, 10) === 1}
            isDriverTipUseCustom={!!parseInt(configs?.driver_tip_use_custom?.value, 10)}
            driverTip={parseInt(configs?.driver_tip_type?.value, 10) === 1
              ? openCarts?.reduce((sum, cart) => sum + cart?.driver_tip, 0)
              : openCarts[0]?.driver_tip_rate}
            useOrderContext
          />
        </DriverTipContainer>
    )
  }

  // What keeps the order from going, in the customer's words, for the one page (a disabled button says why and leads
  // to it): the payment, its card, the student of a school cart
  const missingItems = [
    schoolNeedsStudent && { key: 'student', label: t('MISSING_STUDENT', 'a student'), selector: '[data-doc-section="multi-checkout-order-summary"]' },
    !(paymethodSelected?.paymethod_id || paymethodSelected?.wallet_id) && cartGroup?.result?.balance > 0 && { key: 'payment_method', label: t('MISSING_PAYMENT_METHOD', 'a payment method'), selector: '[data-doc-section="multi-checkout-payment"]' },
    (paymethodSelected?.paymethod_id || paymethodSelected?.wallet_id) && ((paymethodSelected?.paymethod?.gateway === 'stripe' && !paymethodSelected?.paymethod_data) || (paymethodSelected?.gateway === 'stripe' && cardList?.cards?.length === 0)) && { key: 'card', label: t('MISSING_CARD', 'a card'), selector: '[data-doc-section="multi-checkout-payment"]' },
    // what the order type requires (its tip, coupon and card zipcode), as the checkout lists it
    zipcodeMissing && { key: 'zipcode', label: t('MISSING_CARD_ZIPCODE', "your card's zipcode"), selector: '[data-doc-section="multi-checkout-payment"]' },
    driverTipMissing && { key: 'driver_tip', label: t('MISSING_DRIVER_TIP', 'a tip'), selector: '[data-doc-section="multi-checkout-driver-tips"]' },
    couponMissing && { key: 'coupon', label: t('MISSING_COUPON', 'a coupon'), selector: couponInGroup ? '[data-doc-section="multi-checkout-coupon"]' : '[data-doc-section="multi-checkout-order-summary"]' }
  ].filter(Boolean)
  const missingList = !cartGroup?.loading && <MissingList items={missingItems} t={t} />

  // The one button: its slot changes with the width (the bar's, on a phone, when the one page fixes it), there is no
  // other. It carries the amount to pay, the total of every cart
  const placeOrderButton = (
    <Button
      data-doc-control='multi-checkout-place-order'
      {...placeOrderOptions(theme, showBar ? 0 : windowSize?.width)}
      fullWidth
      busy={placing}
      disabled={fieldsPending || (fieldsFailed ? !retryCheckoutFields : (isDisablePlaceOrderButton || cartGroup?.loading))}
      onClick={handlePlaceOrder}
    >
      {fieldsPending
        ? t('LOADING', 'Loading')
        : fieldsFailed
          ? t('CHECKOUT_TRY_AGAIN', 'Try again')
          : placing ? t('PLACING', 'Placing') : labelWithAmount(t('PLACE_ORDER', 'Place Order'), totalCartsPrice != null ? parsePrice(totalCartsPrice) : '')}
    </Button>
  )

  // why the order cannot go as it is (the fields failed to load, or a required card zipcode, tip or
  // coupon is missing), over the button wherever it is: the column's or the phone's bar. The one page names the
  // missing ones in its "Still needed" list, so it only adds the failed read
  const fieldWarnings = (
    <>
      {fieldsFailed && (
        <WarningText>
          {t('CHECKOUT_DETAILS_UNAVAILABLE', "We couldn't load the checkout details")}
        </WarningText>
      )}
      {!isSinglePage && zipcodeMissing && (
        <WarningText>
          {t('WARNING_CARD_ZIPCODE_REQUIRED', 'Your card selected has not zipcode')}
        </WarningText>
      )}
      {!isSinglePage && driverTipMissing && (
        <WarningText role='alert'>
          {t('WARNING_INVALID_DRIVER_TIP', 'Driver Tip is required.')}
        </WarningText>
      )}
      {!isSinglePage && couponMissing && (
        <WarningText role='alert'>
          {t('WARNING_INVALID_COUPON_FIELD', 'Coupon is required.')}
        </WarningText>
      )}
    </>
  )

  // A divider between every two painted content sections of the column,
  // whatever the theme's order (not around the back action and the title)
  const renderMainSections = () => {
    const nodes = []
    let afterContent = false
    sectionItems(sections, 'main', mainSections, { forced: { coupon: couponRequired && couponInGroup, driver_tips: driverTipRequired } }).forEach((item) => {
      const isContent = !MULTI_CHECKOUT_HEAD_SECTIONS.includes(item.key)
      if (isContent && afterContent) nodes.push(<SectionDivider key={`${item.key}-divider`} />)
      nodes.push(<React.Fragment key={item.key}>{item.node}</React.Fragment>)
      afterContent = isContent
    })
    return nodes
  }

  return (
    <>
      {((!cartGroup?.loading && openCarts.length === 0) || invalidSingleCart || !cartUuid)
        ? (
          <NotFoundSource
            headingLevel='h1'
            variant='empty'
            icon='bag'
            content={t('NO_CARTS_YET', "You don't have any carts yet")}
            subtitle={t('NO_CARTS_YET_DESC', 'Add items from a business to start an order.')}
            btnTitle={t('SEARCH_REDIRECT', 'Go to Businesses')}
            onClickButton={handleSearchRedirect}
          />
          )
        : (
          <Container data-doc-section='multi-checkout' data-doc-state={cartGroup?.result?.status || 'loading'}>
            <WrapperLeftContainer>
              <WrapperLeftContent data-doc-section='multi-checkout-details'>
                {renderMainSections()}
              </WrapperLeftContent>
            </WrapperLeftContainer>
            <WrapperRightContainer data-doc-section='multi-checkout-review-and-submit'>
              <CartContainer>
                <CartHeader>
                  <h2>{t('MOBILE_FRONT_YOUR_ORDER', 'Your order')}</h2>
                </CartHeader>
                <div data-doc-section='multi-checkout-order-summary'>
                {openCarts.map((cart, index) => (
                  <div key={cart.uuid} data-doc-section='multi-checkout-business-cart' data-doc-business-index={index}>
                    {isSinglePage && (
                      <StoreStrip $short data-doc-section='multi-checkout-business-header'>
                        {entityLogo(theme, cart?.business).src && (
                          <div className='business-logo'>
                            <img src={entityLogo(theme, cart.business).src} data-logo-plate={entityLogo(theme, cart.business).plate || undefined} alt='' />
                          </div>
                        )}
                        <div className='store-strip-text'>
                          <p className='store-strip-name' title={cart?.business?.name}>{cart?.business?.name}</p>
                          <p>{[typeLabel, momentLabel].filter(Boolean).join(' · ')}</p>
                        </div>
                      </StoreStrip>
                    )}
                    {isSchoolCart(studentCartByUuid[cart.uuid]) && (
                      <CheckoutStudentDetails
                        cart={studentCartByUuid[cart.uuid]}
                        onStudentAssigned={(studentId) => handleStudentAssigned(cart.uuid, studentId)}
                      />
                    )}
                    <Cart
                      cart={cart}
                      isMultiCheckout
                      defaultOpen={isSinglePage}
                      hideBusinessName={isSinglePage}
                      isCartPending={cart?.status === 2}
                      hideCouponInput={configs?.multi_business_checkout_coupon_input_style?.value === 'group'}
                      isProducts={cart?.products?.length || 0}
                      hideDeliveryFee={configs?.checkout_multi_business_enabled?.value === '1' && configs?.multi_business_checkout_show_combined_delivery_fee?.value === '1'}
                      hideDriverTip={configs?.checkout_multi_business_enabled?.value === '1' && configs?.multi_business_checkout_show_combined_driver_tip?.value === '1'}
                      businessConfigs={cart?.business?.configs}
                      productLoading={productLoading}
                      setProductLoading={setProductLoading}
                      callbackAfterUpdateCart={getMultiCart}
                    />
                    <DriverTipDivider />
                  </div>

                ))}
                </div>
                {schoolNeedsStudent && (
                  <WarningText>
                    {t('SCHOOL_SELECT_STUDENT_TO_PLACE', 'Please select a student to place the order.')}
                  </WarningText>
                )}
                {walletCarts.length > 0 && (
                  <WarningText>
                    {t('WARNING_PARTIAL_WALLET_CARTS', 'Important: One or more carts can`t be completed due a partial payment with cash/points wallet and requires to be paid individually')}
                  </WarningText>
                )}
                {openCarts.length > 0 && (
                  <MultiCartPriceContainer>
                    {!!totalCartsFee &&
                      configs?.multi_business_checkout_show_combined_delivery_fee?.value === '1' &&
                      (
                        <span>
                          <p>{t('TOTAL_DELIVERY_FEE', 'Total delivery fee')}</p>
                          <p>{parsePrice(totalCartsFee)}</p>
                        </span>
                      )}
                    {openCarts.reduce((sum, cart) => sum + cart?.driver_tip, 0) > 0 &&
                      configs?.multi_business_checkout_show_combined_driver_tip?.value === '1' &&
                      (
                        <span>
                          <p>{t('DRIVER_TIP', 'Driver tip')}</p>
                          <p>{parsePrice(openCarts.reduce((sum, cart) => sum + cart?.driver_tip, 0))}</p>
                        </span>
                      )}
                    {cartGroup?.result?.payment_events?.length > 0 && (
                      <>
                        {cartGroup?.result?.payment_events?.map(event => (
                          <>
                            <span>
                              <p>{walletName[cartGroup?.result?.wallets?.find(wallet => wallet?.wallet_id === event?.wallet_id)?.type || cartGroup?.result?.wallets?.find(wallet => wallet?.wallet_id === event?.wallet_id)?.wallet?.type]?.name}</p>
                              <p>-{parsePrice(event?.amount, { isTruncable: true })}</p>
                            </span>
                          </>
                        ))}
                      </>
                    )}
                    <div>
                      <span>{t('TOTAL_FOR_ALL_CARTS', 'Total for all Carts')}</span>
                      <span>{parsePrice(totalCartsPrice)}</span>
                    </div>
                    {/* the rewards row: a section of the page (pages.multi_checkout rewards) */}
                    {isSectionVisible('rewards') && isWalletEnabled && !!loyaltyRewardValue && isFinite(loyaltyRewardValue) && (
                      <span>
                        <p>&nbsp;</p>
                        <p>{t('REWARD_LOYALTY_POINT', 'Reward :amount: on loyalty points').replace(':amount:', loyaltyRewardValue)}</p>
                      </span>
                    )}
                    {showDescription && (
                      <p>
                        {t('MULTI_CHECKOUT_DESCRIPTION', 'You will receive a receipt for each business. The payment is not combined between multiple stores. Each payment is processed by the store')}
                      </p>
                    )}
                  </MultiCartPriceContainer>
                )}
              </CartContainer>
              {!disabledStatusses.includes(cartGroup?.result?.status) && (
                !showBar && (
                  <WrapperPlaceOrderButton $sticky={isSinglePage}>
                    {guestOrderBlocked && (
                      <WarningText role='alert'>
                        {t('GUEST_CHECKOUT_DISABLED', 'Guest checkout is not available for this order type.')}
                      </WarningText>
                    )}
                    {fieldWarnings}
                    {placeOrderButton}
                    {isSinglePage && missingList}
                  </WrapperPlaceOrderButton>
                )
              )}
            </WrapperRightContainer>

            {barRoom > 0 && <CheckoutBottomRoom $room={barRoom} />}
            {showBar && (
              <MobileWrapperPlaceOrderButton className={BOTTOM_NAV_DOCKED} ref={barRef}>
                {missingList}
                {guestOrderBlocked && (
                  <WarningText role='alert'>
                    {t('GUEST_CHECKOUT_DISABLED', 'Guest checkout is not available for this order type.')}
                  </WarningText>
                )}
                {fieldWarnings}
                {placeOrderButton}
              </MobileWrapperPlaceOrderButton>
            )}
            <MomentDialog open={momentOpen} onClose={() => setMomentOpen(false)} orderType={orderType} />
            <Alert
              title={t('CHECKOUT ', 'Checkout')}
              content={alertState.content}
              acceptText={t('ACCEPT', 'Accept')}
              open={alertState.open}
              onClose={() => closeAlert()}
              onAccept={() => closeAlert()}
              closeOnBackdrop={false}
            />
            {isOpen && (
              <DialogOverlay
                open={isOpen}
                size='xl'
                onClose={() => setIsOpen(false)}
              >
                <UserDetails
                  isUserDetailsEdit={isUserDetailsEdit}
                  useDefualtSessionManager
                  useSessionUser={!isCustomerMode}
                  isCustomerMode={isCustomerMode}
                  userData={isCustomerMode && customerState.user}
                  userId={isCustomerMode && customerState?.user?.id}
                  requiredFields={requiredFields}
                  isOrderTypeValidationField
                  checkoutFields={checkoutFields}
                  isCheckoutPlace
                  setIsSuccess={setIsSuccess}
                  isCheckoutGuestStyle={!!user?.guest_id}
                  isCheckout
                  isEdit
                  isModal
                  handlePlaceOrderAsGuest={handlePlaceOrderAsGuest}
                  isAllowGuest={guestCheckoutAllowed && (paymethodSelected?.gateway === 'cash' || paymethodSelected?.gateway === 'card_delivery')}
                  onClose={() => {
                    if (!canPlaceOrder()) return
                    setIsOpen(false)
                    handlePlaceOrder()
                  }}
                />
              </DialogOverlay>
            )}
            {openModal.signup && (
              <DialogOverlay
                open={openModal.signup}
                width={AUTH_WINDOW_WIDTH}
                onClose={() => setOpenModal({ ...openModal, signup: false, isGuest: false })}
              >
                <SignUpForm
                  useLoginByCellphone
                  useChekoutFileds
                  handleSuccessSignup={handleSuccessSignup}
                  isPopup
                  isGuest
                />
              </DialogOverlay>
            )}
            {openModal.login && (
              <DialogOverlay
                open={openModal.login}
                width={AUTH_WINDOW_WIDTH}
                onClose={() => setOpenModal({ ...openModal, login: false })}
              >
                <LoginForm
                  handleSuccessLogin={handleSuccessLogin}
                  isPopup
                  isGuest
                />
              </DialogOverlay>
            )}
          </Container>
          )}
    </>
  )
}

export const MultiCheckout = (props) => {
  const multiCheckoutProps = {
    ...props,
    UIComponent: MultiCheckoutUI,
    isListenCartUpdate: true,
    requireCheckoutFields: true
  }
  return <MultiCheckoutController {...multiCheckoutProps} />
}
