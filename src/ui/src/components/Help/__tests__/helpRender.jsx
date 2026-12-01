import React from 'react'
import { useLocation } from 'react-router-dom'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { Help } from '../index'

// The page under test. Apart from `helpWorld` (the test's session, pages and orders, which the mocks of the contexts read), so
// the mocks never wait for the page they replace.

// The theme of a design, with the contact the site gave (`contact`) and what else a test changes
export const helpTheme = (template, { contact = {}, sections, mutate = (values) => values } = {}) => themeWithValues((values) => {
  values.components.help.base.template = template
  Object.entries(contact).forEach(([key, value]) => { values.components.help.base[`contact_${key}`] = value })
  if (sections) values.pages.help.sections = sections.map(([key, visible = true]) => ({ key, visible }))
  return mutate(values)
})

const Where = () => {
  const { pathname, hash } = useLocation()
  return <span data-testid='where'>{`${pathname}${hash}`}</span>
}

export const renderHelp = (theme, entry = '/help') => renderWithProviders(<><Help /><Where /></>, {
  theme,
  initialEntries: [entry],
  routePath: '/help/:topic?'
})
