import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'

// The "+" of the store page's designs (onProductAdd): a product with nothing to choose goes straight to the cart
// (whatever the store's one-click setting says); any other opens its window as a click on it does.

window.scrollTo = vi.fn()
vi.mock('~components/hooks/useFreeDeliveryProgress', () => ({ useFreeDeliveryProgress: () => ({ status: 'none' }) }))
vi.mock('~ui/src/components/ProductForm', () => ({
  ProductForm: ({ onChooseStore }) => (
    <div data-testid='product-form'>
      {onChooseStore && <button type='button' onClick={onChooseStore}>Choose a store</button>}
    </div>
  )
}))
vi.mock('~ui/src/components/Cart', () => ({ Cart: () => <div data-testid='cart' /> }))
vi.mock('~ui/src/components/ProductForm/ProductModal', () => ({
  ProductModal: ({ open, children, dataDocSection }) => (open ? <div data-testid={dataDocSection}>{children}</div> : null)
}))

const product = (overrides = {}) => ({ id: 55, name: 'Soup', extras: [], ingredients: [], inventoried: false, category_id: 10, ...overrides })

const renderListing = async ({ added = product(), auth = true, open = true, moment = null, cart = {}, oneClick = false, brand = false, pending = false, destination = null } = {}) => {
  vi.resetModules()
  const addProduct = vi.fn().mockResolvedValue(true)
  const updateProduct = vi.fn().mockResolvedValue(true)
  const setAlert = vi.fn()
  const chooseBeforeAdd = vi.fn().mockReturnValue(true)
  const business = { id: 1, slug: 'demo-store', open, categories: [{ id: 10, products: [added] }] }
  vi.doMock('../franchise-destination', async (importOriginal) => ({ ...await importOriginal(), readSharedDestinationProduct: vi.fn().mockResolvedValue(destination) }))
  vi.doMock('~components/contexts/ConfigContext', () => ({ useConfig: () => [{ configs: { add_product_with_one_click: { value: oneClick ? '1' : '0' } } }] }))
  vi.doMock('~components/contexts/OrderContext', () => ({
    useOrder: () => [{ carts: cart, options: { type: 2, moment }, loading: false }, { addProduct, updateProduct, setAlert }]
  }))
  vi.doMock('~components/contexts/SessionContext', () => ({ useSession: () => [{ auth, user: {} }, { login: vi.fn() }] }))
  vi.doMock('~ui/src/components/RenderProductsLayout', () => ({
    RenderProductsLayout: ({ onProductAdd, onProductClick }) => (
      <>
        <button type='button' data-testid='product' onClick={() => onProductClick(added)}>Soup</button>
        <button type='button' data-testid='add' onClick={() => onProductAdd(added)}>+</button>
      </>
    )
  }))
  vi.doMock('~components/components/BusinessAndProductList', () => ({
    BusinessAndProductList: ({ UIComponent, ...rest }) => {
      const [productModal, setProductModal] = React.useState({ product: null, loading: false, error: null })
      return (
        <UIComponent
          businessState={{ business, loading: false, error: null }}
          categoryState={{ products: [], loading: false }}
          categorySelected={{ id: 1, name: 'Menu' }}
          productModal={productModal}
          updateProductModal={(value) => setProductModal((previous) => ({ ...previous, product: value }))}
          onProductRedirect={vi.fn()}
          handleChangeSearch={vi.fn()}
          errors={[]}
          notFound={false}
          setNotFound={vi.fn()}
          alertState={{ open: false, content: [] }}
          setAlertState={vi.fn()}
          {...rest}
        />
      )
    }
  }))
  const { BusinessProductsListing } = await import('../index')
  const { BrandMenuContext } = await import('../brandMenu')
  const { FranchiseCartActions } = await import('~/contexts/FranchiseCartContext')
  const requestCart = vi.fn().mockReturnValue(pending)
  renderWithProviders(
    <FranchiseCartActions value={{ menu: { franchiseId: 8 }, menuChoicePending: pending, requestCart, chooseBeforeAdd }}>
      <BrandMenuContext.Provider value={brand ? { name: 'Brand' } : null}>
        <BusinessProductsListing />
      </BrandMenuContext.Provider>
    </FranchiseCartActions>
  )
  return { addProduct, updateProduct, setAlert, requestCart, chooseBeforeAdd }
}

const press = () => act(async () => { fireEvent.click(screen.getByTestId('add')) })
const pressProduct = () => act(async () => { fireEvent.click(screen.getByTestId('product')) })

describe('BusinessProductsListing: the "+" (onProductAdd)', () => {
  it('lets a brand-menu one-click product enter the provisional cart before store choice', async () => {
    const { addProduct, requestCart } = await renderListing({ brand: true, pending: true, oneClick: true })
    await pressProduct()
    expect(addProduct).toHaveBeenCalledWith(expect.objectContaining({ id: 55 }), { business_id: 1 }, true)
    expect(requestCart).not.toHaveBeenCalled()
  })

  it('requires store choice before quick-adding on a branch reached directly', async () => {
    const { addProduct, requestCart } = await renderListing({ pending: true, oneClick: true })
    await press()
    expect(requestCart).toHaveBeenCalledTimes(1)
    expect(addProduct).not.toHaveBeenCalled()
  })

  it('a product with no options goes straight to the cart, with no window', async () => {
    const { addProduct } = await renderListing()
    await press()
    expect(addProduct).toHaveBeenCalledTimes(1)
    expect(addProduct.mock.calls[0][0]).toMatchObject({ id: 55, quantity: 1 })
    expect(addProduct.mock.calls[0][0].ingredients).toEqual({})
    expect(screen.queryByTestId('product-customization-dialog')).not.toBeInTheDocument()
  })

  it('one already in the cart adds one more to its line', async () => {
    const cart = { 7: { business: { slug: 'demo-store' }, business_id: 1, products: [{ id: 55, code: 'abc', quantity: 2 }] } }
    const { addProduct, updateProduct } = await renderListing({ cart })
    await press()
    expect(addProduct).not.toHaveBeenCalled()
    expect(updateProduct.mock.calls[0][0]).toEqual({ id: 55, code: 'abc', quantity: 3 })
  })

  it('a product with options opens its window instead', async () => {
    const { addProduct } = await renderListing({ added: product({ extras: [{ id: 1 }] }) })
    await press()
    expect(addProduct).not.toHaveBeenCalled()
    expect(screen.getByTestId('product-customization-dialog')).toBeInTheDocument()
  })

  it('a product with ingredients opens its window instead of skipping selection', async () => {
    const { addProduct } = await renderListing({ added: product({ ingredients: [{ id: 21, name: 'Cheese' }] }) })
    await press()
    expect(addProduct).not.toHaveBeenCalled()
    expect(screen.getByTestId('product-customization-dialog')).toBeInTheDocument()
  })

  it('a one-click product card with ingredients opens its window instead of adding directly', async () => {
    const { addProduct } = await renderListing({ added: product({ ingredients: [{ id: 21, name: 'Cheese' }] }), oneClick: true })
    await pressProduct()
    expect(addProduct).not.toHaveBeenCalled()
    expect(screen.getByTestId('product-customization-dialog')).toBeInTheDocument()
  })

  it('a guest can open an ingredient product from its card, including in one-click mode', async () => {
    const { addProduct } = await renderListing({ added: product({ ingredients: [{ id: 21, name: 'Cheese' }] }), auth: false, oneClick: true })
    await pressProduct()
    expect(addProduct).not.toHaveBeenCalled()
    expect(screen.getByTestId('product-customization-dialog')).toBeInTheDocument()
  })

  it('shows a quick-add failure without replacing a more detailed order alert', async () => {
    const { addProduct, setAlert } = await renderListing()
    addProduct.mockResolvedValueOnce(false)
    await press()
    expect(setAlert).toHaveBeenCalledTimes(1)
    const useFallback = setAlert.mock.calls[0][0]
    expect(useFallback({ show: false })).toEqual({ show: true, content: 'Failed to add product' })
    expect(useFallback({ show: true, content: 'The API error' })).toEqual({ show: true, content: 'The API error' })
  })

  it('a guest, an inventoried product or a closed store with no moment chosen open the window too', async () => {
    for (const setup of [{ auth: false }, { added: product({ inventoried: true }) }, { open: false }]) {
      const { addProduct } = await renderListing(setup)
      await press()
      expect(addProduct).not.toHaveBeenCalled()
      expect(screen.getByTestId('product-customization-dialog')).toBeInTheDocument()
      document.body.innerHTML = ''
    }
  })

  it('a closed store with a moment chosen adds straight to the cart', async () => {
    const { addProduct } = await renderListing({ open: false, moment: '2030-01-01 12:00:00' })
    await press()
    expect(addProduct).toHaveBeenCalledTimes(1)
  })
})

describe('the brand menu when its main store is closed', () => {
  const store = { id: 6, slug: 'open-branch', open: true }

  it('waits for selection and adds a verified simple product only to the open branch', async () => {
    const { addProduct, chooseBeforeAdd } = await renderListing({ brand: true, open: false, destination: product({ price: 13 }) })
    await press()
    expect(addProduct).not.toHaveBeenCalled()
    const [choose] = chooseBeforeAdd.mock.calls[0]
    await expect(choose(store, { type: 2, addProductOnce: ({ submit }) => submit() })).resolves.toEqual({ location: '/store/open-branch' })
    expect(addProduct).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 55, price: 13 }), { business_id: 6 }, false)
  })

  it('opens a verified product for configuration and adds nothing before the destination choices', async () => {
    const configured = product({ extras: [{ id: 27 }] })
    const { addProduct, chooseBeforeAdd } = await renderListing({ brand: true, open: false, added: configured, destination: configured })
    await press()
    fireEvent.click(screen.getByRole('button', { name: 'Choose a store' }))
    const [choose] = chooseBeforeAdd.mock.calls[0]
    const result = await choose(store, { type: 2 })
    expect(result.location.state.franchiseProductTarget).toEqual({ businessSlug: store.slug, categoryId: 10, productId: 55 })
    expect(addProduct).not.toHaveBeenCalled()
  })

  it('names the requested product at the branch when there is no verified match', async () => {
    const { addProduct, chooseBeforeAdd } = await renderListing({ brand: true, open: false })
    await press()
    const [choose] = chooseBeforeAdd.mock.calls[0]
    expect((await choose(store, { type: 2 })).location.state.franchiseRequestedProduct).toEqual({ businessSlug: store.slug, name: 'Soup' })
    expect(addProduct).not.toHaveBeenCalled()
  })

  it('does not add if the attempt was cancelled during the catalog read', async () => {
    const { addProduct, chooseBeforeAdd } = await renderListing({ brand: true, open: false, destination: product() })
    await press()
    const [choose] = chooseBeforeAdd.mock.calls[0]
    await expect(choose(store, { type: 2, signal: AbortSignal.abort() })).resolves.toBe(false)
    expect(addProduct).not.toHaveBeenCalled()
  })
})
