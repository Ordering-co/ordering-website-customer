import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { orderTypeRequired, projectRequired, useProfileRequirements } from '../useProfileRequirements'

// What the stores ask of an account in order to order : the order type's validation fields, and the project's
// checkout fields while they are not known.

const mocks = vi.hoisted(() => ({
  api: { root: 'https://api.example.test' },
  token: 'token-1',
  orderType: 1,
  project: {}
}))

vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [mocks.api] }))
vi.mock('~components/contexts/SessionContext', () => ({ useSession: () => [{ token: mocks.token }] }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [{ options: { type: mocks.orderType } }] }))
vi.mock('~components/contexts/ValidationsFieldsContext', () => ({ useValidationFields: () => [{ loading: false, fields: { checkout: mocks.project } }] }))

const field = (code, orderType, required, extra = {}) => ({ order_type_id: orderType, enabled: true, required, validation_field: { code, enabled: true, required: false }, ...extra })

const FIELDS = [
  field('name', 1, true),
  field('lastname', 1, true),
  field('mobile_phone', 1, true),
  field('email', 1, false),
  field('name', 2, true),
  field('lastname', 2, false),
  field('mobile_phone', 2, false)
]

const Probe = ({ user, report }) => {
  report(useProfileRequirements(user))
  return null
}
const run = (user) => {
  let last
  render(<Probe user={user} report={(value) => { last = value }} />)
  return () => last
}

describe('what the stores ask of an account', () => {
  beforeEach(() => {
    mocks.orderType = 1
    mocks.project = {
      name: { enabled: true, required: true },
      lastname: { enabled: true, required: false },
      cellphone: { enabled: true, required: true },
      birthdate: { enabled: false, required: true },
      address: { enabled: true, required: true }
    }
    global.fetch = vi.fn(() => Promise.resolve({ json: () => Promise.resolve({ result: FIELDS }) }))
  })
  afterEach(() => { delete global.fetch })

  it('while the order type\'s fields are not known it is the project\'s checkout fields that are enabled and required, and only those the account holds', () => {
    expect(projectRequired({ fields: { checkout: mocks.project } })).toEqual(['name', 'cellphone'])
  })

  it('an order type\'s fields: its enabled and required ones, a field it leaves unset taking the project\'s; a guest by required_with_guest', () => {
    expect(orderTypeRequired(FIELDS, 1, false)).toEqual(['name', 'lastname', 'cellphone'])
    expect(orderTypeRequired(FIELDS, 2, false)).toEqual(['name'])
    const unset = [{ order_type_id: 3, enabled: null, required: null, validation_field: { code: 'email', enabled: true, required: true } }]
    expect(orderTypeRequired(unset, 3, false)).toEqual(['email'])
    const guest = [{ order_type_id: 1, enabled: true, required: false, required_with_guest: true, validation_field: { code: 'email' } }]
    expect(orderTypeRequired(guest, 1, true)).toEqual(['email'])
    expect(orderTypeRequired(guest, 1, false)).toEqual([])
  })

  it('asks the API for the order types\' fields with the session\'s token and uses those of the order type being ordered', async () => {
    const result = run({ name: 'Ana', lastname: '', cellphone: '', email: 'a@b.co' })
    // the project's first: the phone and the name are what it asks
    expect(result().required).toEqual(['name', 'cellphone'])
    await waitFor(() => expect(result().required).toEqual(['name', 'lastname', 'cellphone']))
    expect(global.fetch).toHaveBeenCalledWith('https://api.example.test/validation_field_order_types', expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer token-1' })
    }))
    expect(result().missing).toEqual(['lastname', 'cellphone'])
  })

  it('a pickup asks less than a delivery', async () => {
    mocks.orderType = 2
    const result = run({ name: '', cellphone: '' })
    await waitFor(() => expect(result().required).toEqual(['name']))
    expect(result().missing).toEqual(['name'])
  })

  it('keeps the project\'s fields when the API cannot be read', async () => {
    global.fetch = vi.fn(() => Promise.reject(new Error('offline')))
    const result = run({ name: 'Ana', cellphone: '' })
    await waitFor(() => expect(global.fetch).toHaveBeenCalled())
    expect(result().required).toEqual(['name', 'cellphone'])
    expect(result().missing).toEqual(['cellphone'])
  })

  it('a guest\'s phone and email are the guest_* fields', () => {
    mocks.project = { cellphone: { enabled: true, required: true }, email: { enabled: true, required: true } }
    const result = run({ guest_id: 'g', guest_cellphone: '5550100', guest_email: '', cellphone: '', email: '' })
    expect(result().missing).toEqual(['email'])
  })
})
