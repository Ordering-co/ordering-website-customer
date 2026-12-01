import React from 'react'

import { ProductForm } from '~ui/src/components/ProductForm'
import { ProductModal } from '~ui/src/components/ProductForm/ProductModal'

/* The product window of "Order again": the product of a store the customer ordered from, added to the cart with its
   options as in the store. Its own file so the form (and what it brings) loads when the first dish is chosen. */
const ReorderProductModal = ({ product, onSave, onClose }) => (
  <ProductModal width='min(100%, 95ch)' open onClose={onClose} hideCloseDefault>
    <ProductForm
      businessSlug={product?.business?.slug}
      businessId={product?.businessId}
      categoryId={product?.category_id}
      productId={product?.product_id}
      onSave={onSave}
      closeModalProductForm={onClose}
    />
  </ProductModal>
)

export default ReorderProductModal
