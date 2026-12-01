import React from 'react'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { PageSections } from '..'

const section = (id, settings = {}) => ({ id, type: 'html', order: 0, visible: true, settings, text: { html: `<p>${id}</p>` } })
const themeOf = (pageWidth) => themeWithValues((values) => {
  values.components.theme.base.page_width = pageWidth
  values.components.theme.base.page_max_width = 1200
  return values
})
const column = (container, id) => container.querySelector(`#page-section-${id} > div`)
const band = (container, id) => container.querySelector(`#page-section-${id}`)

describe('PageSections: the width of a section (`settings.width`)', () => {
  it('without a value the section follows the theme\'s Page width and has no wrapper of its own', () => {
    const { container } = renderWithProviders(<PageSections sections={[section('a')]} />, { theme: themeOf('contained') })
    expect(container.querySelector('[data-section-width]')).toBeNull()
    expect(getComputedStyle(column(container, 'a')).maxWidth).toBe('1200px')
    const full = renderWithProviders(<PageSections sections={[section('b')]} />, { theme: themeOf('full') })
    expect(getComputedStyle(column(full.container, 'b')).maxWidth).toBe('100%')
  })

  it('`contained` stops at the contained maximum even when the theme\'s Page width is full', () => {
    const { container } = renderWithProviders(<PageSections sections={[section('a', { width: 'contained' })]} />, { theme: themeOf('full') })
    expect(container.querySelector('[data-section-width="contained"]')).not.toBeNull()
    expect(getComputedStyle(column(container, 'a')).maxWidth).toBe('1200px')
  })

  it('`full` bleeds: no limit on the column and no side space on the band, whatever the theme says', () => {
    const { container } = renderWithProviders(<PageSections sections={[section('a', { width: 'full' }), section('c')]} />, { theme: themeOf('contained') })
    expect(container.querySelector('[data-section-width="full"]')).not.toBeNull()
    expect(getComputedStyle(column(container, 'a')).maxWidth).toBe('none')
    // (jsdom does not fold the logical `padding-inline` into `padding-left`, so it is read as written)
    expect(getComputedStyle(band(container, 'a')).getPropertyValue('padding-inline')).toBe('0')
    expect(getComputedStyle(band(container, 'c')).getPropertyValue('padding-inline')).toBe('')
  })

  it('the legal tabs of a privacy page take the width of the first legal section', () => {
    const legal = (id, settings) => ({ ...section(id, settings), type: 'rich_text', text: { title: id, body: `<p>${id}</p>` } })
    const sections = [legal('restaurant', { width: 'full' }), legal('platform')]
    const { container } = renderWithProviders(<PageSections sections={sections} slug='privacy' title='Privacy' />, { theme: themeOf('contained') })
    expect(container.querySelector('[data-section-width="full"] [data-page-section="legal"]')).not.toBeNull()
    const plain = renderWithProviders(<PageSections sections={[legal('restaurant'), legal('platform')]} slug='privacy' title='Privacy' />, { theme: themeOf('contained') })
    expect(plain.container.querySelector('[data-section-width]')).toBeNull()
    expect(plain.container.querySelector('[data-page-section="legal"]')).not.toBeNull()
  })

  it('an unknown width is ignored, and the others of the page keep their own', () => {
    const { container } = renderWithProviders(
      <PageSections sections={[section('a', { width: 'huge' }), section('b', { width: 'full' }), section('c')]} />,
      { theme: themeOf('contained') }
    )
    expect(Array.from(container.querySelectorAll('[data-section-width]')).map((node) => node.dataset.sectionWidth)).toEqual(['full'])
    expect(getComputedStyle(column(container, 'a')).maxWidth).toBe('1200px')
    expect(getComputedStyle(column(container, 'c')).maxWidth).toBe('1200px')
  })
})
