import React, { useEffect, useRef, useState } from 'react'
import { ReferralGlyph1, ReferralGlyph2, ReferralGlyph3, ReferralGlyph4, ReferralGlyph5, ReferralGlyph6, ReferralGlyph7, ReferralGlyph8, ReferralGlyph9, ReferralGlyph10, ReferralGlyph11, ReferralGlyph12, ReferralGlyph13, ReferralGlyph14, ReferralGlyph15, ReferralGlyph16, ReferralGlyph17, ReferralGlyph18 } from '~ui/src/components/Icon/referralGlyphs'
import { useHistory } from 'react-router-dom'
import { InviteAndEarn as InviteAndEarnController } from '~components/components/InviteAndEarn'
import { useApi } from '~components/contexts/ApiContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSession } from '~components/contexts/SessionContext'
import { useValidationFields } from '~components/contexts/ValidationsFieldsContext'
import { isCheckoutCouponEnabled, orderTypeCouponEnabled } from '~ui/src/utils/checkoutCouponEnabled'
import { normalizeCheckoutField } from '~ui/src/utils/checkoutFields'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { RewardModal } from './RewardModal'
import { money, participantCondition, rewardPhrase } from './programConditions'
import { awaitsVerification, couponRedeemed, isAvailableReward, isExpired, rewardVerificationAsk, rewardVerifyLabel } from './rewardAccess'
import { ReferralVerifyDialog } from './ReferralVerifyDialog'
import {
  ActionButton,
  Activity,
  Amount,
  ApplyBar,
  ApplyLead,
  Bone,
  bone,
  BonusCard,
  BoneRow,
  ButtonCell,
  ButtonGrid,
  Card,
  CardTitle,
  CloseButton,
  Code,
  Conditions,
  CouponCodeButton,
  Container,
  Empty,
  EmptyText,
  EmptyTitle,
  Expiry,
  FieldLabel,
  Grid,
  GotItButton,
  Headline,
  Hero,
  HeroTop,
  InfoTrigger,
  InviteBadge,
  KindBadge,
  KindCard,
  KindCopy,
  KindText,
  KindTitle,
  KindTitleRow,
  LockMark,
  LockOverlay,
  LockText,
  LockTitle,
  MiniTrack,
  RedeemBox,
  SummaryBox,
  SummaryLabel,
  SummaryRow,
  Ladder,
  LinkBox,
  LinkField,
  Notice,
  OrderNowButton,
  Panel,
  PrivacyNote,
  RewardCard,
  RewardLead,
  RowMain,
  RowMeta,
  RowTitle,
  Rows,
  ProgressFill,
  ProgramTerms,
  ProgressTrack,
  ShareBody,
  ShareFrame,
  SoftIcon,
  StatCard,
  StatIcon,
  StepIcon,
  StepMain,
  StepPill,
  StepSub,
  StepTitle,
  Stack,
  StoreName,
  StatLabel,
  StatValue,
  Stats,
  StatusBadge,
  Step,
  StepIndex,
  Steps,
  Tab,
  Tabs,
  TextButton,
  Ticket,
  TitleLine,
  TierRow,
  TiersHint,
  TypeMark,
  FriendCard,
  FriendGrid,
  FriendIdentity,
  Initials,
  VisuallyHidden
} from './styles'

export { awaitsVerification, isAvailableReward, rewardPhrase }

const amountText = (reward, parsePrice) => reward?.value_kind === 'percentage'
  ? `${reward?.value ?? ''}%`
  : money(reward?.value, parsePrice)

const rewardTitle = (reward, t, parsePrice, parseNumber) => {
  const points = typeof parseNumber === 'function' ? parseNumber : parsePrice
  if (reward?.reward_type === 'cash') {
    return t('REFERRAL_CASHBACK', '+_value_ cashback').replace('_value_', money(reward.value, parsePrice))
  }
  if (reward?.reward_type === 'credit_point') {
    return t('REFERRAL_WALLET_CREDITS', '+_value_ wallet credits').replace('_value_', money(reward.value, points))
  }
  if (reward?.reward_type === 'coupon') {
    return t('REFERRAL_PROMO_COUPON_TITLE', '_value_ off promo coupon').replace('_value_', amountText(reward, parsePrice))
  }
  return t('REFERRAL_OFF_NEXT_ORDER', '_value_ off next order').replace('_value_', amountText(reward, parsePrice))
}

const rewardSubtitle = (reward, t) => {
  if (couponRedeemed(reward)) {
    const store = reward.business_name || t('REFERRAL_STORE', 'store')
    return t('REFERRAL_COUPON_USED_AT', 'Promo coupon already applied to an order at _store_').replace('_store_', store)
  }
  if (reward?.status === 'used') return t('REFERRAL_USED_SUBTITLE', 'Discount already used on a previous order')
  if (reward?.reserved && reward?.status === 'pending') return t('REFERRAL_APPLIED_TO_ORDER', 'Applied to an order')
  if (isExpired(reward)) {
    const formatted = new Date(reward.expires_at).toLocaleDateString()
    return t('REFERRAL_EXPIRED_SUBTITLE', 'Reward expired on _date_ before being used').replace('_date_', formatted)
  }
  if (reward?.reward_type === 'discount') {
    return reward.participant === 'inviter'
      ? t('REFERRAL_EARNED_INVITING', 'Earned for inviting a friend')
      : t('REFERRAL_WELCOME_REWARD', "Welcome reward from your friend's invite")
  }
  if (reward?.reward_type === 'coupon') return ''
  if (reward?.reward_type === 'cash' || reward?.reward_type === 'credit_point') {
    return t('REFERRAL_ADDED_WALLET_SUBTITLE', 'Automatically added to your Wallet balance')
  }
  return ''
}

const rewardBadge = (reward, t) => {
  if (couponRedeemed(reward) || reward?.status === 'used') return { tone: 'used', label: t('REFERRAL_STATUS_USED', 'Used') }
  if (isExpired(reward)) return { tone: 'expired', label: t('REFERRAL_STATUS_EXPIRED', 'Expired') }
  if (reward?.reserved && reward?.status === 'pending') return { tone: 'checkout', label: t('REFERRAL_APPLIED_TO_ORDER', 'Applied to an order') }
  if (reward?.status === 'pending') return { tone: 'checkout', label: t('REFERRAL_READY_TO_USE', 'Ready to use') }
  if (reward?.status === 'delivered' && (reward.reward_type === 'cash' || reward.reward_type === 'credit_point')) {
    return { tone: 'wallet', label: t('REFERRAL_ADDED_WALLET', 'Added to Wallet') }
  }
  return { tone: 'used', label: reward?.status || '' }
}

const historyRank = (reward) => {
  if (reward?.status === 'delivered' && (reward.reward_type === 'cash' || reward.reward_type === 'credit_point')) return 0
  if (couponRedeemed(reward) || reward?.status === 'used') return 1
  if (isExpired(reward)) return 2
  return 1
}

const expiryText = (reward, t) => {
  const formatted = reward?.expires_at ? new Date(reward.expires_at).toLocaleDateString() : ''
  return formatted
    ? t('REFERRAL_EXPIRES', 'Expires _date_').replace('_date_', formatted)
    : t('REFERRAL_NO_EXPIRY', 'No expiration date')
}

const LockGlyph = () => (
  <ReferralGlyph1 />
)

const TicketIcon = () => (
  <ReferralGlyph2 />
)

const LinkGlyph = () => (
  <ReferralGlyph3 />
)

const CopyGlyph = () => (
  <ReferralGlyph4 />
)

const ShareGlyph = () => (
  <ReferralGlyph5 />
)

const GiftGlyph = () => (
  <ReferralGlyph6 />
)

const TagGlyph = () => (
  <ReferralGlyph7 />
)

const CouponGlyph = () => (
  <ReferralGlyph8 />
)

const WalletGlyph = () => (
  <ReferralGlyph9 />
)

const UserCheckGlyph = () => (
  <ReferralGlyph10 />
)

const friendInitials = (alias) => {
  if (!alias || /^Invitee\s+\d+$/.test(alias)) return ''
  return alias
    .replace(/\./g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('')
}

const joinedLine = (friend, t) => {
  if (!friend?.created_at) return t('REFERRAL_SIGNED_UP', 'Signed up with your referral')
  const date = new Date(friend.created_at)
  if (Number.isNaN(date.getTime())) return t('REFERRAL_SIGNED_UP', 'Signed up with your referral')
  const formatted = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return t('REFERRAL_JOINED_ON', 'Joined _date_').replace('_date_', formatted)
}

const absoluteLink = (link) => {
  if (!link) return ''
  if (/^https?:\/\//.test(link)) return link
  if (typeof window === 'undefined') return link
  return `${window.location.origin}${link.startsWith('/') ? '' : '/'}${link}`
}

const InviteAndEarnUI = (props) => {
  const {
    loading,
    error,
    conditions,
    code,
    link,
    remainingRewardedInvites,
    completedOrdersCount,
    nextUnlock,
    pendingBenefits,
    obtainedBenefits,
    invitees,
    refreshReferralProgram
  } = props
  const [, t] = useLanguage()
  const [{ parsePrice, parseNumber }] = useUtils()
  const history = useHistory()
  const [ordering] = useApi()
  const [{ token, user }] = useSession()
  const [{ options }] = useOrder()
  const [validationFields] = useValidationFields()
  const [orderTypeRows, setOrderTypeRows] = useState(null)
  const couponReady = !validationFields?.loading && orderTypeRows !== null && options?.type != null
  const couponEnabled = !couponReady || isCheckoutCouponEnabled(
    validationFields?.fields?.checkout?.coupon?.enabled,
    orderTypeCouponEnabled(orderTypeRows, options?.type)
  )
  const [copied, setCopied] = useState('')
  const [tab, setTab] = useState('available')
  const [tiersOpen, setTiersOpen] = useState(false)
  const [applyOpen, setApplyOpen] = useState(false)
  const [policyOpen, setPolicyOpen] = useState(false)
  const [detail, setDetail] = useState(null)
  const [verifyOpen, setVerifyOpen] = useState(false)
  const detailHeld = awaitsVerification(detail)
  const timer = useRef(null)
  const shareLink = absoluteLink(link)
  const invitesLeft = Number(remainingRewardedInvites) || 0
  const invitesLocked = invitesLeft === 0
  const completedOrders = Number(completedOrdersCount) || 0
  const tiers = [...(conditions?.tiers || [])].sort((left, right) => Number(left.completed_orders_required) - Number(right.completed_orders_required))
  const highestTierOrders = tiers.reduce((max, tier) => Math.max(max, Number(tier.completed_orders_required) || 0), 0)
  const extraEvery = Number(conditions?.extra_invite_every_orders) || 0
  const extraGrant = Number(conditions?.extra_invites_granted) || 1
  const friendReward = rewardPhrase(conditions?.participants?.invitee, t, parsePrice)
  const yourReward = rewardPhrase(conditions?.participants?.inviter, t, parsePrice)
  const friendTerms = participantCondition(conditions?.participants?.invitee, t('GIVE', 'Give'), t, parsePrice)
  const yourTerms = participantCondition(conditions?.participants?.inviter, t('GET', 'Get'), t, parsePrice)
  const shareText = t('REFERRAL_SHARE_MESSAGE', 'Join me with my referral link and we both earn a reward.')

  useEffect(() => () => clearTimeout(timer.current), [])

  useEffect(() => {
    if (!token || !ordering?.root) return undefined
    let cancelled = false
    const load = async () => {
      try {
        const response = await fetch(`${ordering.root}/validation_field_order_types`, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          }
        })
        const content = await response.json()
        if (!cancelled) setOrderTypeRows(content?.error ? [] : (content?.result || []).map(normalizeCheckoutField))
      } catch (error) {
        if (!cancelled) setOrderTypeRows([])
      }
    }
    load()
    return () => { cancelled = true }
  }, [ordering?.root, token])

  const markCopied = (which) => {
    setCopied(which)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(''), 2000)
  }

  const copy = async (value, which) => {
    if (!value || !navigator.clipboard?.writeText) return
    await navigator.clipboard.writeText(value)
    markCopied(which)
  }

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: t('INVITE_AND_EARN', 'Invite and earn'),
          text: shareText,
          url: shareLink
        })
        return
      } catch (shareError) {
        if (shareError?.name === 'AbortError') return
      }
    }
    await copy(`${shareText} ${shareLink}`.trim(), 'share')
  }

  const rewards = [...(pendingBenefits || []), ...(obtainedBenefits || [])]
  const availableRewards = rewards.filter(item => isAvailableReward(item))
  const historyRewards = rewards
    .filter(item => !isAvailableReward(item))
    .sort((left, right) => historyRank(left) - historyRank(right))

  const tabs = [
    { id: 'available', label: t('REFERRAL_AVAILABLE_COUNT', 'Available rewards (_count_)').replace('_count_', String(availableRewards.length)) },
    { id: 'history', label: t('REFERRAL_HISTORY_COUNT', 'Reward history (_count_)').replace('_count_', String(historyRewards.length)) },
    { id: 'friends', label: t('REFERRAL_FRIENDS_COUNT', 'Invited friends (_count_)').replace('_count_', String(invitees?.length || 0)) }
  ]

  const rewardRow = (item, index) => {
    const badge = rewardBadge(item, t)
    const held = awaitsVerification(item)
    const availableCoupon = !held && item.reward_type === 'coupon' && isAvailableReward(item)
    const availableDiscount = !held && item.reward_type === 'discount' && isAvailableReward(item)
    const couponsOff = availableCoupon && !couponEnabled
    const dim = held || couponsOff
      ? 'muted'
      : isExpired(item)
        ? 'expired'
        : (couponRedeemed(item) || item?.status === 'used')
            ? 'used'
            : ''
    const title = rewardTitle(item, t, parsePrice, parseNumber)
    const store = item.business_name || t('REFERRAL_QUALIFYING_STORE', 'qualifying store')
    const couponKey = `coupon-${index}`
    const couponCopied = copied === couponKey
    const detailsLabel = t('REFERRAL_DETAILS_FOR', 'Details for _title_').replace('_title_', title)
    return (
      <RewardCard key={`${item.reward_type}-${item.status}-${index}`} $dim={dim}>
        <RewardLead>
          <TypeMark aria-hidden='true'>
            {item.reward_type === 'cash' || item.reward_type === 'credit_point' ? <WalletGlyph /> : item.reward_type === 'coupon' ? <CouponGlyph /> : <TagGlyph />}
          </TypeMark>
          <RowMain>
            {availableDiscount || availableCoupon
              ? (
              <TitleLine>
                <RowTitle>{title}</RowTitle>
                <InfoTrigger
                  type='button'
                  aria-label={detailsLabel}
                  onClick={() => {
                    setApplyOpen(false)
                    setDetail(item)
                  }}
                >
                  <ReferralGlyph11 />
                </InfoTrigger>
              </TitleLine>
                )
              : <RowTitle>{title}</RowTitle>}
            {availableDiscount && (
              <RowMeta>
                {t('REFERRAL_VALID_ANY', 'Valid at any store')}
                {' · '}
                <Expiry>{expiryText(item, t)}</Expiry>
              </RowMeta>
            )}
            {availableCoupon && (
              <RowMeta>
                {couponsOff
                  ? t('REFERRAL_COUPON_DISABLED_LINE', 'Valid at _store_ · Checkout coupon box is currently disabled').replace('_store_', store)
                  : (
                    <>
                      {t('REFERRAL_VALID_ONLY_AT', 'Valid only at')}{' '}
                      <StoreName>{store}</StoreName>
                      {' · '}
                      <Expiry>{expiryText(item, t)}</Expiry>
                    </>
                    )}
              </RowMeta>
            )}
            {held && (
              <RowMeta>{t('REFERRAL_VERIFY_TO_USE_HINT', 'Verify your email or your phone to use this reward.')}</RowMeta>
            )}
            {!held && !availableDiscount && !availableCoupon && rewardSubtitle(item, t) && (
              <RowMeta>{rewardSubtitle(item, t)}</RowMeta>
            )}
          </RowMain>
        </RewardLead>
        {held && (
          <OrderNowButton type='button' onClick={() => setVerifyOpen(true)}>
            {rewardVerifyLabel(rewardVerificationAsk(user), t)}
          </OrderNowButton>
        )}
        {!held && availableCoupon && couponsOff && (
          <StatusBadge $tone='used'>{t('REFERRAL_PROMO_DISABLED', 'Promo codes disabled')}</StatusBadge>
        )}
        {!held && availableCoupon && item.coupon_code && (
          <CouponCodeButton
            type='button'
            $copied={couponCopied}
            aria-label={couponCopied ? t('COPIED', '✓ Copied!') : t('REFERRAL_COPY_CODE', 'Copy _code_').replace('_code_', item.coupon_code)}
            onClick={() => {
              if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('ordering.pendingReferralCoupon', item.coupon_code)
              copy(item.coupon_code, couponKey)
            }}
          >
            {couponCopied ? t('COPIED', '✓ Copied!') : item.coupon_code}
            {couponCopied ? null : <CopyGlyph />}
          </CouponCodeButton>
        )}
        {!held && availableDiscount && (
          <OrderNowButton type='button' onClick={() => history.push('/search')}>
            {t('REFERRAL_ORDER_NOW', 'Order now')}
          </OrderNowButton>
        )}
        {!held && !availableCoupon && !availableDiscount && (
          <StatusBadge $tone={badge.tone}>{badge.label}</StatusBadge>
        )}
      </RewardCard>
    )
  }

  if (!loading && conditions?.status !== 'active') return null

  if (loading) {
    return (
      <Container aria-busy='true'>
        <VisuallyHidden>{t('LOADING', 'Loading')}</VisuallyHidden>
        <Hero>
          <HeroTop>
            <Bone $w={bone.heroTitleW} $h={bone.heroTitleH} />
            <Bone $w={bone.badgeW} $h={bone.badgeH} $pill />
          </HeroTop>
          <Steps>
            <Bone $w={bone.stepAW} $h={bone.stepH} $pill />
            <Bone $w={bone.stepBW} $h={bone.stepH} $pill />
            <Bone $w={bone.stepCW} $h={bone.stepH} $pill />
          </Steps>
        </Hero>
        <Grid>
          <Card>
            <Stack>
              <Bone $w={bone.labelW} $h={bone.labelH} />
              <Bone $h={bone.amountH} />
              <Bone $w={bone.shortW} $h={bone.labelH} />
              <Bone $h={bone.controlH} />
              <BoneRow>
                <Bone $h={bone.controlH} />
                <Bone $h={bone.controlH} />
              </BoneRow>
            </Stack>
          </Card>
          <Activity>
            <Tabs>
              <Bone $w={bone.tabAW} $h={bone.tabH} />
              <Bone $w={bone.tabBW} $h={bone.tabH} />
              <Bone $w={bone.tabCW} $h={bone.tabH} />
            </Tabs>
            <Panel>
              <Bone $h={bone.rowH} />
              <Bone $h={bone.rowShortH} />
              <Bone $h={bone.rowShortH} />
            </Panel>
          </Activity>
        </Grid>
      </Container>
    )
  }

  return (
    <Container>
      {!loading && error && (
        <>
          <Notice role='alert'>{t('REFERRAL_LOAD_ERROR', 'The referral program could not be loaded.')}</Notice>
          <Button type='button' appearance='outline' color='primary' cta={false} onClick={refreshReferralProgram}>
            {t('RETRY', 'Retry')}
          </Button>
        </>
      )}
      {!loading && !error && (
        <>
          <Hero>
            <HeroTop>
              <Headline>
                {t('GIVE', 'Give')} <Amount>{friendReward}</Amount>, {t('GET', 'Get')} <Amount>{yourReward}</Amount>
              </Headline>
              <InviteBadge type='button' $locked={invitesLocked} onClick={() => setTiersOpen(true)}>
                {invitesLocked ? <LockGlyph /> : <TicketIcon />}
                {invitesLocked
                  ? t('REFERRAL_INVITES_NONE_SHORT', '0 invites left')
                  : t('REFERRAL_INVITES_LEFT', '_count_ _word_ left')
                    .replace('_count_', String(invitesLeft))
                    .replace('_word_', invitesLeft === 1 ? t('REFERRAL_INVITE', 'invite') : t('REFERRAL_INVITES', 'invites'))}
                <ReferralGlyph12 />
              </InviteBadge>
            </HeroTop>
            <ProgramTerms>
              <p>{friendTerms}</p>
              <p>{yourTerms}</p>
            </ProgramTerms>
            <Steps aria-label={t('REFERRAL_HOW_IT_WORKS', 'How it works')}>
              <Step><StepIndex>1</StepIndex>{t('REFERRAL_STEP_SHARE', 'Share your code or link')}</Step>
              <Step><StepIndex>2</StepIndex>{t('REFERRAL_STEP_ORDER', 'Friend completes their qualifying order')}</Step>
              <Step><StepIndex>3</StepIndex>{t('REFERRAL_STEP_ENJOY', 'You both enjoy your rewards')}</Step>
            </Steps>
          </Hero>
          <Grid>
            <Card>
              <CardTitle>{t('REFERRAL_SHARE_INVITE', 'Share and invite')}</CardTitle>
              <ShareFrame $locked={invitesLocked}>
              <ShareBody $locked={invitesLocked} aria-disabled={invitesLocked}>
              <Stack>
                <div>
                  <FieldLabel>{t('REFERRAL_YOUR_CODE', 'Your code')}</FieldLabel>
                  <Ticket onClick={() => copy(code, 'code')}>
                    <Code>{code || t('REFERRAL_NO_CODE', 'No code yet')}</Code>
                    <ActionButton
                      type='button'
                      $copied={copied === 'code'}
                      disabled={invitesLocked || !code}
                      onClick={(event) => {
                        event.stopPropagation()
                        copy(code, 'code')
                      }}
                    >
                      {copied === 'code' ? t('REFERRAL_COPIED', '✓ Copied!') : t('COPY_CODE', 'Copy code')}
                    </ActionButton>
                  </Ticket>
                </div>
                <div>
                  <FieldLabel>{t('REFERRAL_YOUR_LINK', 'Your link')}</FieldLabel>
                  <LinkBox>
                    <LinkGlyph />
                    <LinkField title={shareLink} aria-label={t('REFERRAL_YOUR_LINK', 'Your link')}>{shareLink}</LinkField>
                  </LinkBox>
                  <ButtonGrid>
                    <ButtonCell>
                    <ActionButton
                      type='button'
                      $block
                      $quiet
                      $copied={copied === 'link'}
                      disabled={invitesLocked || !shareLink}
                      onClick={() => copy(shareLink, 'link')}
                    >
                      <CopyGlyph />
                      {copied === 'link' ? t('REFERRAL_LINK_COPIED', '✓ Link copied!') : t('COPY_LINK', 'Copy link')}
                    </ActionButton>
                    </ButtonCell>
                    <ButtonCell>
                    <ActionButton type='button' $block disabled={invitesLocked} $copied={copied === 'share'} onClick={share}>
                      <ShareGlyph />
                      {copied === 'share' ? t('REFERRAL_SHARE_COPIED', 'Copied share link!') : t('SHARE', 'Share')}
                    </ActionButton>
                    </ButtonCell>
                  </ButtonGrid>
                </div>
              </Stack>
              </ShareBody>
              {invitesLocked && (
                <LockOverlay>
                  <LockMark aria-hidden='true'><LockGlyph /></LockMark>
                  <LockTitle>{t('REFERRAL_INVITES_USED_TITLE', "You've used all your current invites")}</LockTitle>
                  {nextUnlock && (
                    <LockText>
                      {t('REFERRAL_NEXT_UNLOCK', 'Complete _remaining_ more _orders_ (_done_/_required_ completed) to unlock +_grant_ _invites_.')
                        .replace('_remaining_', String(nextUnlock.orders_remaining))
                        .replace('_orders_', Number(nextUnlock.orders_remaining) === 1 ? t('REFERRAL_ORDER', 'order') : t('REFERRAL_ORDERS', 'orders'))
                        .replace('_done_', String(completedOrders))
                        .replace('_required_', String(nextUnlock.orders_required))
                        .replace('_grant_', String(nextUnlock.invites_granted))
                        .replace('_invites_', Number(nextUnlock.invites_granted) === 1 ? t('REFERRAL_INVITE', 'invite') : t('REFERRAL_INVITES', 'invites'))}
                    </LockText>
                  )}
                  {nextUnlock && (
                    <ProgressTrack>
                      <ProgressFill $percent={Math.min(100, Math.round((completedOrders / Number(nextUnlock.orders_required || 1)) * 100))} />
                    </ProgressTrack>
                  )}
                  <TextButton type='button' onClick={() => setTiersOpen(true)}>
                    {t('REFERRAL_VIEW_TIERS', 'View unlock tiers')}
                  </TextButton>
                </LockOverlay>
              )}
              </ShareFrame>
            </Card>
            <Activity>
              <Tabs role='tablist' aria-label={t('REFERRAL_ACTIVITY', 'Your referral activity')}>
                {tabs.map((item) => (
                  <Tab
                    key={item.id}
                    type='button'
                    role='tab'
                    id={`referral-tab-${item.id}`}
                    aria-selected={tab === item.id}
                    aria-controls={`referral-panel-${item.id}`}
                    $active={tab === item.id}
                    onClick={() => setTab(item.id)}
                  >
                    {item.label}
                  </Tab>
                ))}
              </Tabs>
              <Panel role='tabpanel' id={`referral-panel-${tab}`} aria-labelledby={`referral-tab-${tab}`}>
                {tab === 'available' && availableRewards.length > 0 && (
                  <ApplyBar>
                    <ApplyLead>
                      <ReferralGlyph13 />
                      {t('REFERRAL_REWARDS_SUMMARY', 'Rewards are applied during checkout depending on their type.')}
                    </ApplyLead>
                    <InfoTrigger
                      type='button'
                      aria-label={t('REFERRAL_HOW_TO_APPLY', 'How to apply')}
                      onClick={() => {
                        setDetail(null)
                        setApplyOpen(true)
                      }}
                    >
                      {t('REFERRAL_HOW_TO_APPLY', 'How to apply')}
                      <ReferralGlyph14 />
                    </InfoTrigger>
                  </ApplyBar>
                )}
                {tab === 'available' && availableRewards.length === 0 && (
                  <Empty>
                    <SoftIcon aria-hidden='true'><GiftGlyph /></SoftIcon>
                    <EmptyTitle>{t('REFERRAL_NONE_AVAILABLE', 'No rewards ready')}</EmptyTitle>
                    <EmptyText>{t('REFERRAL_NONE_AVAILABLE_HINT', 'A checkout discount appears here when a friend qualifies and it has not expired.')}</EmptyText>
                  </Empty>
                )}
                {tab === 'available' && availableRewards.length > 0 && (
                  <Rows>{availableRewards.map(rewardRow)}</Rows>
                )}
                {tab === 'history' && historyRewards.length === 0 && (
                  <Empty>
                    <SoftIcon aria-hidden='true'><WalletGlyph /></SoftIcon>
                    <EmptyTitle>{t('REFERRAL_NONE_HISTORY', 'No reward history yet')}</EmptyTitle>
                    <EmptyText>{t('REFERRAL_NONE_HISTORY_HINT', 'Used discounts, expired rewards, and wallet credits show up here.')}</EmptyText>
                  </Empty>
                )}
                {tab === 'history' && historyRewards.length > 0 && (
                  <Rows>{historyRewards.map(rewardRow)}</Rows>
                )}
                {tab === 'friends' && !invitees?.length && (
                  <Empty>
                    <SoftIcon aria-hidden='true'><UserCheckGlyph /></SoftIcon>
                    <EmptyTitle>{t('REFERRAL_NO_FRIENDS', 'No friends invited yet')}</EmptyTitle>
                    <EmptyText>{t('REFERRAL_NO_FRIENDS_HINT', 'Share your code and the people who join will appear here.')}</EmptyText>
                  </Empty>
                )}
                {tab === 'friends' && invitees?.length > 0 && (
                  <>
                    <PrivacyNote>{t('REFERRAL_FRIENDS_PRIVACY', "Last names are abbreviated to protect your friends' privacy.")}</PrivacyNote>
                    <FriendGrid>
                      {[...(invitees || [])].sort((left, right) => {
                        const leftTime = left?.created_at ? new Date(left.created_at).getTime() : 0
                        const rightTime = right?.created_at ? new Date(right.created_at).getTime() : 0
                        return rightTime - leftTime
                      }).map((item, index) => {
                        const letters = friendInitials(item.alias)
                        return (
                          <FriendCard key={`friend-${item.alias}-${index}`}>
                            <FriendIdentity>
                              <SoftIcon aria-hidden='true'>
                                {letters ? <Initials>{letters}</Initials> : <UserCheckGlyph />}
                              </SoftIcon>
                              <RowMain>
                                <RowTitle>{item.alias}</RowTitle>
                                <RowMeta $nowrap>{joinedLine(item, t)}</RowMeta>
                              </RowMain>
                            </FriendIdentity>
                            <StatusBadge $tone={item.order_completed ? 'wallet' : 'waiting'}>
                              {item.order_completed
                                ? t('REFERRAL_ORDER_COMPLETED', '✓ Order completed')
                                : t('REFERRAL_AWAITING_ORDER', 'Awaiting first order')}
                            </StatusBadge>
                          </FriendCard>
                        )
                      })}
                    </FriendGrid>
                  </>
                )}
              </Panel>
            </Activity>
            <Conditions>
              <p>{t('REFERRAL_CANCELLED_ASK', 'Cancelled order?')}</p>
              <Button type='button' appearance='link' color='primary' cta={false} onClick={() => setPolicyOpen(true)}>
                {t('REFUND_POLICY', 'Refund policy')}
              </Button>
            </Conditions>
          </Grid>
          {policyOpen && (
            <RewardModal
              title={t('REFUND_POLICY', 'Refund policy')}
              onClose={() => setPolicyOpen(false)}
              footer={(
                <GotItButton type='button' onClick={() => setPolicyOpen(false)}>
                  {t('REFERRAL_GOT_IT', 'Got it')}
                </GotItButton>
              )}
            >
              <KindCard>
                <TypeMark aria-hidden='true'><Icon name='check' /></TypeMark>
                <KindCopy>
                  <KindTitle>{t('REFERRAL_POLICY_JUSTIFIED_TITLE', 'A reason is required')}</KindTitle>
                  <KindText>{t('REFERRAL_POLICY_JUSTIFIED_BODY', 'A reason is required to return a referral discount. Contact our support team to request it.')}</KindText>
                </KindCopy>
              </KindCard>
              <KindCard>
                <TypeMark aria-hidden='true'><Icon name='clock' /></TypeMark>
                <KindCopy>
                  <KindTitle>{t('REFERRAL_POLICY_EXPIRY_TITLE', 'When a return is allowed')}</KindTitle>
                  <KindText>{t('REFERRAL_POLICY_EXPIRY_BODY', 'Only a referral discount can be returned, and only for a cancelled order that was not completed and did not fail delivery. An expired discount cannot be returned, and a restored discount keeps its original expiration date and is not extended.')}</KindText>
                </KindCopy>
              </KindCard>
              <KindCard>
                <TypeMark aria-hidden='true'><Icon name='lifeBuoy' /></TypeMark>
                <KindCopy>
                  <KindTitle>{t('REFERRAL_POLICY_LIMIT_TITLE', 'Restoration limits')}</KindTitle>
                  <KindText>{t('REFERRAL_POLICY_LIMIT_BODY', 'A returned discount can be used again. Each referral discount can only be restored up to the limit set by the referral program.')}</KindText>
                </KindCopy>
              </KindCard>
            </RewardModal>
          )}
          {applyOpen && (
            <RewardModal
              title={t('REFERRAL_HOW_TITLE', 'How to apply your rewards')}
              onClose={() => setApplyOpen(false)}
              footer={(
                <GotItButton type='button' onClick={() => setApplyOpen(false)}>
                  {t('REFERRAL_GOT_IT', 'Got it')}
                </GotItButton>
              )}
            >
              <KindCard>
                <TypeMark aria-hidden='true'><TagGlyph /></TypeMark>
                <KindCopy>
                  <KindTitleRow>
                    <KindTitle>{t('REFERRAL_ORDER_DISCOUNTS', 'Order Discounts')}</KindTitle>
                    <KindBadge>{t('REFERRAL_ANY_STORE_BADGE', 'Valid at any store')}</KindBadge>
                  </KindTitleRow>
                  <KindText>{t('REFERRAL_ORDER_DISCOUNT_HOW', 'At checkout, open Offers and coupons and apply your referral discount. You can use one per order.')}</KindText>
                </KindCopy>
              </KindCard>
              <KindCard>
                <TypeMark aria-hidden='true'><CouponGlyph /></TypeMark>
                <KindCopy>
                  <KindTitleRow>
                    <KindTitle>{t('REFERRAL_STORE_COUPONS', 'Store Promo Coupons')}</KindTitle>
                    <KindBadge>{t('REFERRAL_SINGLE_STORE', 'Single store')}</KindBadge>
                  </KindTitleRow>
                  <KindText>{t('REFERRAL_STORE_COUPON_HELP', "Valid only at the specific store where the qualifying referral order was placed. Copy the REF code from your reward card and paste it into the promo code field at that store's checkout.")}</KindText>
                </KindCopy>
              </KindCard>
            </RewardModal>
          )}
          {detail && (
            <RewardModal
              title={rewardTitle(detail, t, parsePrice, parseNumber)}
              icon={<TypeMark aria-hidden='true'>{detail.reward_type === 'coupon' ? <CouponGlyph /> : <TagGlyph />}</TypeMark>}
              onClose={() => setDetail(null)}
              footer={(
                <>
                  <CloseButton type='button' onClick={() => setDetail(null)}>{t('CLOSE', 'Close')}</CloseButton>
                  {!detailHeld && detail.reward_type === 'coupon' && couponEnabled && (
                    <GotItButton
                      type='button'
                      disabled={!detail.coupon_code}
                      onClick={() => {
                        if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('ordering.pendingReferralCoupon', detail.coupon_code)
                        copy(detail.coupon_code, `modal-${detail.coupon_code}`)
                      }}
                    >
                      {copied === `modal-${detail.coupon_code}`
                        ? t('COPIED', '✓ Copied!')
                        : t('REFERRAL_COPY_CODE_NAMED', 'Copy code (_code_)').replace('_code_', detail.coupon_code || '')}
                    </GotItButton>
                  )}
                  {!detailHeld && !(detail.reward_type === 'coupon' && couponEnabled) && (
                    <GotItButton type='button' onClick={() => { setDetail(null); history.push('/search') }}>
                      {t('REFERRAL_ORDER_NOW', 'Order now')}
                    </GotItButton>
                  )}
                </>
              )}
            >
              <SummaryBox>
                <SummaryRow>
                  <SummaryLabel>{t('REFERRAL_HOW_EARNED', 'How you earned it')}</SummaryLabel>
                  {detail.reward_type === 'coupon'
                    ? t('REFERRAL_COUPON_EARNED', 'Unlocked from a referral order at _store_').replace('_store_', detail.business_name || t('REFERRAL_QUALIFYING_STORE', 'qualifying store'))
                    : detail.participant === 'inviter'
                      ? t('REFERRAL_EARNED_INVITING', 'Earned for inviting a friend')
                      : t('REFERRAL_WELCOME_FROM_FRIEND', "Welcome reward from a friend's invite")}
                </SummaryRow>
                <SummaryRow>
                  <SummaryLabel>{t('REFERRAL_WHERE_IT_WORKS', 'Where it works')}</SummaryLabel>
                  {detail.reward_type === 'coupon'
                    ? t('REFERRAL_VALID_EXCLUSIVE', 'Valid exclusively at _store_').replace('_store_', detail.business_name || t('REFERRAL_QUALIFYING_STORE', 'qualifying store'))
                    : t('REFERRAL_VALID_MARKET', 'Valid at any store on the marketplace')}
                </SummaryRow>
                <SummaryRow>
                  <SummaryLabel>{t('REFERRAL_EXPIRATION', 'Expiration date')}</SummaryLabel>
                  {expiryText(detail, t)}
                </SummaryRow>
              </SummaryBox>
              {detailHeld && (
                <RedeemBox>
                  {t('REFERRAL_VERIFY_TO_USE_HINT', 'Verify your email or your phone to use this reward.')}
                </RedeemBox>
              )}
              {!detailHeld && detail.reward_type === 'coupon' && !couponEnabled && (
                <RedeemBox>
                  {t('REFERRAL_COUPON_BOX_OFF', 'Store promo code entry is currently turned off in checkout settings, so this code cannot be entered on an order.')}
                </RedeemBox>
              )}
              {!detailHeld && (detail.reward_type !== 'coupon' || couponEnabled) && (
                <RedeemBox>
                  {detail.reward_type === 'coupon'
                    ? t('REFERRAL_COUPON_REDEEM_BOX', 'Copy code _code_ and paste it in the promo code box at _store_ checkout.')
                      .replace('_code_', detail.coupon_code || t('REFERRAL_THE_CODE', 'the code'))
                      .replace('_store_', detail.business_name || t('REFERRAL_QUALIFYING_STORE', 'qualifying store'))
                    : t('REFERRAL_DISCOUNT_APPLY_IN_OFFERS', 'Apply it at checkout from Offers and coupons.')}
                </RedeemBox>
              )}
            </RewardModal>
          )}
          {verifyOpen && (
            <ReferralVerifyDialog
              onClose={() => setVerifyOpen(false)}
              onVerified={() => {
                setVerifyOpen(false)
                refreshReferralProgram?.()
              }}
            />
          )}
          {tiersOpen && (
            <RewardModal
              title={t('REFERRAL_TIERS_TITLE', 'How to unlock referral invites')}
              onClose={() => setTiersOpen(false)}
              footer={(
                <>
                  <CloseButton type='button' onClick={() => setTiersOpen(false)}>{t('REFERRAL_GOT_IT', 'Got it')}</CloseButton>
                  <GotItButton type='button' onClick={() => { setTiersOpen(false); history.push('/search') }}>
                    {t('REFERRAL_START_ORDER', 'Start an order')}
                  </GotItButton>
                </>
              )}
            >
                <TiersHint>{t('REFERRAL_TIERS_HINT', 'Earn more invites automatically as you complete orders.')}</TiersHint>
                <Stats>
                  <StatCard>
                    <StatIcon aria-hidden='true'>
                      <ReferralGlyph15 />
                    </StatIcon>
                    <div>
                      <StatLabel>{t('REFERRAL_COMPLETED_SHORT', 'Completed orders')}</StatLabel>
                      <StatValue>{completedOrders}</StatValue>
                    </div>
                  </StatCard>
                  <StatCard>
                    <StatIcon aria-hidden='true'><TicketIcon /></StatIcon>
                    <div>
                      <StatLabel>{t('REFERRAL_AVAILABLE_INVITES', 'Available invites')}</StatLabel>
                      <StatValue>{invitesLeft}</StatValue>
                    </div>
                  </StatCard>
                </Stats>
                <Ladder>
                  {tiers.map((tier) => {
                    const required = Number(tier.completed_orders_required) || 0
                    const grant = Number(tier.invites_granted) || 1
                    const unlocked = completedOrders >= required
                    const isNext = !unlocked && required === Number(tiers.find(item => completedOrders < Number(item.completed_orders_required))?.completed_orders_required)
                    const inviteWord = grant === 1 ? t('REFERRAL_INVITE', 'invite') : t('REFERRAL_INVITES', 'invites')
                    const grantLabel = `+${grant} ${inviteWord}`
                    const tone = unlocked ? 'done' : isNext ? 'next' : 'locked'
                    const title = isNext
                      ? t('REFERRAL_NEXT_TITLE', 'Next unlock: _count_ completed orders').replace('_count_', String(required))
                      : required === 0
                        ? t('REFERRAL_STARTER', 'Starter invite')
                        : t('REFERRAL_COMPLETE_ORDERS', 'Complete _count_ orders').replace('_count_', String(required))
                    const remaining = Math.max(0, required - completedOrders)
                    return (
                      <TierRow key={`${tier.position}-${required}`} $next={isNext} $future={!unlocked && !isNext}>
                        <StepIcon $tone={tone} aria-hidden='true'>
                          {unlocked && (
                            <ReferralGlyph16 />
                          )}
                          {isNext && (
                            <ReferralGlyph17 />
                          )}
                          {!unlocked && !isNext && <LockGlyph />}
                        </StepIcon>
                        <StepMain>
                          <StepTitle>{title}</StepTitle>
                          {unlocked && (
                            <StepSub>
                              {required === 0
                                ? t('REFERRAL_UNLOCKED_JOIN', 'Unlocked when you join')
                                : t('REFERRAL_MILESTONE', 'Milestone reached')}
                            </StepSub>
                          )}
                          {isNext && (
                            <StepSub>
                              {t('REFERRAL_MORE_TO_GO', '_count_ more _orders_ to go')
                                .replace('_count_', String(remaining))
                                .replace('_orders_', remaining === 1 ? t('REFERRAL_ORDER', 'order') : t('REFERRAL_ORDERS', 'orders'))}
                            </StepSub>
                          )}
                          {isNext && (
                            <MiniTrack>
                              <ProgressFill $percent={required > 0 ? Math.min(100, Math.round((completedOrders / required) * 100)) : 0} />
                            </MiniTrack>
                          )}
                        </StepMain>
                        <StepPill $tone={tone}>
                          {unlocked ? `${grantLabel} · ${t('REFERRAL_UNLOCKED', 'Unlocked')}` : grantLabel}
                        </StepPill>
                      </TierRow>
                    )
                  })}
                </Ladder>
                {extraEvery > 0 && (
                  <BonusCard>
                    <StatIcon aria-hidden='true'>
                      <ReferralGlyph18 />
                    </StatIcon>
                    <div>
                      <StepTitle>{t('REFERRAL_KEEP_TITLE', 'Keep earning forever')}</StepTitle>
                      <span>
                        {t('REFERRAL_KEEP_AFTER', 'After reaching _orders_ orders, you automatically unlock ').replace('_orders_', String(highestTierOrders))}
                        <strong>
                          {t('REFERRAL_KEEP_GRANT', '+_grant_ _invites_ every _every_ completed orders')
                            .replace('_grant_', String(extraGrant))
                            .replace('_invites_', extraGrant === 1 ? t('REFERRAL_INVITE', 'invite') : t('REFERRAL_INVITES', 'invites'))
                            .replace('_every_', String(extraEvery))}
                        </strong>
                        .
                      </span>
                    </div>
                  </BonusCard>
                )}
            </RewardModal>
          )}
        </>
      )}
    </Container>
  )
}

export const InviteAndEarn = (props) => (
  <InviteAndEarnController {...props} UIComponent={InviteAndEarnUI} />
)
