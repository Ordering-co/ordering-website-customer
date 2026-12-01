import React from 'react'
import loadable from '@loadable/component'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSession } from '~components/contexts/SessionContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { lazyRetry } from '~/components/LazyRetry'
import { useAuthEntry } from '~ui/src/components/AuthPage/authAccess'
import { Notice, SkeletonRow, SignInState, SrOnly, List } from './favoritesStyles'

// The login windows open on interaction: firebase and the phone metadata stay out of the page's chunk
const AuthDialog = loadable(() => lazyRetry(() => import('./FavoriteAuthDialog')))

/**
 * A kind that has not answered yet (nothing loaded, loading); the page waits for every kind before it draws its tabs or
 * its sections, so nothing moves under the customer's eyes.
 */
export const isPending = (data) => !!data && data.loading && data.items.length === 0

export const FavoriteSkeleton = () => {
  const [, t] = useLanguage()
  return (
    <div aria-busy='true' data-doc-state='loading'>
      <SrOnly role='status'>{t('LOADING', 'Loading')}</SrOnly>
      <List aria-hidden='true'>
        {[...Array(5).keys()].map((index) => (
          <li key={index}>
            <SkeletonRow>
              <Skeleton height='100%' style={{ aspectRatio: '1' }} />
              <div><Skeleton width='70%' /><Skeleton width='45%' /></div>
              <div><Skeleton /><Skeleton width='70%' /></div>
            </SkeletonRow>
          </li>
        ))}
      </List>
    </div>
  )
}

// `hearts` false: the theme hides every heart, so there is nothing to tap and the page does not say to
export const FavoriteEmpty = ({ onExplore, hearts = true }) => {
  const [, t] = useLanguage()
  return (
    <div data-doc-state='empty'>
      <NotFoundSource
        headingLevel='h2'
        variant='empty'
        icon='heartBs'
        content={t('FAVORITES_EMPTY_TITLE', 'You have no favorites yet')}
        subtitle={hearts ? t('FAVORITES_EMPTY_TEXT', 'Tap the heart on a store or a dish to save it here.') : undefined}
        btnTitle={t('FAVORITES_EXPLORE_STORES', 'Explore stores')}
        onClickButton={onExplore}
      />
    </div>
  )
}

// A request that failed with nothing to show: what happened in words, and a way to try again (never the API's text)
export const FavoriteFailed = ({ onRetry }) => {
  const [, t] = useLanguage()
  return (
    <div data-doc-state='error' role='alert'>
      <NotFoundSource
        headingLevel='h2'
        variant='notFound'
        icon='heartBs'
        content={t('FAVORITES_LOAD_ERROR', 'We couldn’t load your favorites')}
        btnTitle={t('RETRY', 'Retry')}
        onClickButton={onRetry}
      />
    </div>
  )
}

// One kind could not be loaded while the others were: the page shows what it has and says so, with a way to try that kind again
export const FavoritePartial = ({ onRetry }) => {
  const [, t] = useLanguage()
  return (
    <Notice role='alert' data-doc-state='partial-error'>
      <span>{t('FAVORITES_LOAD_ERROR', 'We couldn’t load your favorites')}</span>
      <Button size='sm' appearance='outline' color='neutral' onClick={onRetry}>{t('RETRY', 'Retry')}</Button>
    </Notice>
  )
}

/**
 * A customer without a session: the page is there and says why it has nothing, with the way in (the login window of the
 * site, the same forms the header opens). Once signed in, the page the route renders is the favorites.
 */
export const FavoriteSignIn = () => {
  const [, t] = useLanguage()
  const [{ auth }] = useSession()
  const { openAuth } = useAuthEntry()
  const [open, setOpen] = React.useState(false)
  return (
    <SignInState data-doc-state='guest'>
      <Icon name='heartOutline' aria-hidden='true' />
      <h2>{t('FAVORITES_SIGN_IN_TITLE', 'Log in to see your favorites')}</h2>
      <p>{t('FAVORITES_SIGN_IN_TEXT', 'Save stores, dishes and orders to come back to them in one tap.')}</p>
      <Button color='primary' size='md' onClick={() => { if (!openAuth('login')) setOpen(true) }}>{t('LOGIN', 'Login')}</Button>
      {open && !auth && <AuthDialog onClose={() => setOpen(false)} />}
    </SignInState>
  )
}
