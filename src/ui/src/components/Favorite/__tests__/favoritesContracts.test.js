import { describe, expect, it, vi } from 'vitest'

// The page leans on contexts and controllers of the submodule that the other tests of the page stand in for or call by name.
// Here they are the real modules (the setup's mocks undone): what the page reads from them exists and is exported.
vi.unmock('~components/contexts/SessionContext')
vi.unmock('~components/contexts/OrderContext')
vi.unmock('~components/contexts/EventContext')
vi.unmock('~components/contexts/ConfigContext')
vi.unmock('~components/contexts/SiteContext')
vi.unmock('~components/contexts/UtilsContext')
vi.unmock('~components/contexts/LanguageContext')
vi.unmock('~components/contexts/ApiContext')

describe('what the favorites page reads from the submodule', () => {
  it('the contexts it calls are exported hooks', async () => {
    const names = {
      SessionContext: 'useSession',
      OrderContext: 'useOrder',
      EventContext: 'useEvent',
      ConfigContext: 'useConfig',
      SiteContext: 'useSite',
      UtilsContext: 'useUtils',
      LanguageContext: 'useLanguage',
      ApiContext: 'useApi'
    }
    for (const [file, hook] of Object.entries(names)) {
      const loaded = await import(/* @vite-ignore */ `~components/contexts/${file}`)
      expect(typeof loaded[hook], `${file}.${hook}`).toBe('function')
    }
  })

  it('the controllers it wraps are exported and take the props the page gives them', async () => {
    const { FavoriteList } = await import('~components/components/FavoriteList')
    const { BusinessController } = await import('~components/components/BusinessController')
    const { SingleProductCard } = await import('~components/components/SingleProductCard')
    const { SingleOrderCard } = await import('~components/components/SingleOrderCard')
    ;[FavoriteList, BusinessController, SingleProductCard, SingleOrderCard].forEach((controller) => expect(typeof controller).toBe('function'))
  })

  it('the controller of each kind hands the UI what the page reads (checked in its source)', async () => {
    const { readFileSync } = await import('node:fs')
    const source = (name) => readFileSync(`${process.cwd()}/src/@/components/src/components/${name}/index.js`, 'utf8')
    expect(source('FavoriteList')).toMatch(/favoriteList=\{favoriteList\}[\s\S]*pagination=\{pagination\}[\s\S]*getFavoriteList=\{getFavoriteList\}[\s\S]*handleReorder=\{handleReorder\}[\s\S]*reorderState=\{reorderState\}/)
    expect(source('BusinessController')).toContain('handleFavoriteBusiness={handleFavoriteBusiness}')
    expect(source('BusinessController')).toContain('handleUpdateBusinessList(businessState?.business?.id, { favorite: isAdd })')
    expect(source('SingleProductCard')).toContain('handleFavoriteProduct={handleFavoriteProduct}')
    expect(source('SingleProductCard')).toContain('handleUpdateProducts(productId, { favorite: isAdd })')
    expect(source('SingleOrderCard')).toContain('handleFavoriteOrder={handleFavoriteOrder}')
    expect(source('SingleOrderCard')).toContain('handleUpdateOrderList(order?.id, { favorite: isAdd })')
    expect(source('SingleOrderCard')).toContain('handleRemoveCart={handleRemoveCart}')
  })
})
