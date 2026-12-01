import React from 'react'
import { describe, expect, it } from 'vitest'
import { HeaderStoreSlot, LogoHeader } from '../styles'
import { HEADER_STORE_SLOT_ATTRIBUTE, HEADER_STORE_SLOT_SELECTOR } from '../behindHeader'
import { renderWith, themeWithValues } from '../../../styles/__tests__/themeTestUtils'

// The store's back arrow and name go in the row, after the logo (implementation notes, fixed header; the logo stays)
const row = (content, logoFirst = false) => {
  const slot = <HeaderStoreSlot data-testid='slot' {...{ [HEADER_STORE_SLOT_ATTRIBUTE]: '' }}>{content}</HeaderStoreSlot>
  const logo = <LogoHeader data-testid='logo'><img alt='Logo' src='/logo.png' /></LogoHeader>
  return renderWith(themeWithValues(), <div>{logoFirst ? <>{logo}{slot}</> : <>{slot}{logo}</>}</div>)
}

describe('the header\'s store slot', () => {
  it('has the selector the store page looks for', () => {
    const { getByTestId } = row(null)
    expect(getByTestId('slot').matches(HEADER_STORE_SLOT_SELECTOR)).toBe(true)
  })

  it('empty it has no box and the logo shows', () => {
    const { getByTestId } = row(null)
    expect(window.getComputedStyle(getByTestId('slot')).display).toBe('none')
    expect(window.getComputedStyle(getByTestId('logo').parentElement).display).toBe('flex')
  })

  it('with the store in it, before the logo (Marketplace), the logo gives its place up', () => {
    const { getByTestId } = row(<p>Demo Store</p>)
    expect(window.getComputedStyle(getByTestId('slot')).display).toBe('flex')
    expect(window.getComputedStyle(getByTestId('logo').parentElement).display).toBe('none')
  })

  it('with the store in it, after the logo (Single Restaurant, implementation notes), the logo stays', () => {
    const { getByTestId } = row(<p>Demo Store</p>, true)
    expect(window.getComputedStyle(getByTestId('slot')).display).toBe('flex')
    expect(window.getComputedStyle(getByTestId('logo').parentElement).display).toBe('flex')
  })
})
