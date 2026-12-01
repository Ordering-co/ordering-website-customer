import React from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { LanguageSelector, languageOptions } from '~ui/src/components/LanguageSelector'
import { Select } from '~ui/src/design-system/components/Select'
import { slotSize } from '~/utils/themeGroups'
import { LanguageCode } from './styles'

// All codes occupy the same grid cell so changing languages cannot resize the trigger.
const renderSelectedLabel = (selected, options) => (
  <LanguageCode>
    <span>{selected.showOnSelected}</span>
    {options.map((option) => <span key={option.value} data-language-code={option.showOnSelected} aria-hidden='true' />)}
  </LanguageCode>
)

const LanguagePreview = ({ languages }) => {
  const theme = useTheme()
  const [{ language }, t] = useLanguage()
  const options = languageOptions(languages, renderSelectedLabel)
  const value = options.some((option) => option.value === language?.code) ? language.code : languages[0].code
  return <Select size={slotSize(theme, 'header', 'language')} aria-label={t('LANGUAGE', 'Language')} options={options} value={value} readOnly inert='' aria-hidden tabIndex={-1} />
}

export const MarketplaceLanguageSelector = ({ isServer, enabledLanguages }) => {
  const preview = enabledLanguages?.length > 1 ? <LanguagePreview languages={enabledLanguages} /> : null
  return isServer ? preview : <LanguageSelector renderSelectedLabel={renderSelectedLabel} loadingFallback={preview} />
}
