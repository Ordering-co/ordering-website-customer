import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { LanguageSelectorList } from '../index'

// the languages come from the shared store (one request for the header, the menu and the profile)
vi.mock('~ui/src/hooks/useEnabledLanguages', () => ({
  useEnabledLanguages: () => ({ loading: false, hasMultiple: true, languages: [{ code: 'en', name: 'English' }, { code: 'es', name: 'Spanish' }] })
}))

vi.mock('~components/components/LanguageSelector', () => ({
  LanguageSelector: ({ UIComponent, ...rest }) => (
    <UIComponent
      languagesState={{
        loading: false,
        languages: [
          { code: 'en', name: 'English' },
          { code: 'es', name: 'Spanish' }
        ]
      }}
      currentLanguage='en'
      handleChangeLanguage={vi.fn()}
      {...rest}
    />
  )
}))

describe('LanguageSelectorList', () => {
  it('lists available languages', () => {
    const { getByText } = renderWithProviders(<LanguageSelectorList />)
    expect(getByText('English')).toBeInTheDocument()
    expect(getByText('Spanish')).toBeInTheDocument()
  })
})
