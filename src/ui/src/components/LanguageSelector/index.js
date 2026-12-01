import React from 'react'
import { LanguageSelector as LanguageSelectorController } from '~components/components/LanguageSelector'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { Select } from '~ui/src/design-system/components/Select'
import { slotSize } from '~/utils/themeGroups'
import { useEnabledLanguages } from '../../hooks/useEnabledLanguages'

export const languageOptions = (languages, renderSelectedLabel) => {
  const options = languages?.map((language) => ({ value: language.code, content: language.name, showOnSelected: language.code?.toUpperCase() }))
  options?.sort((a, b) => (a.content > b.content) ? 1 : ((b.content > a.content) ? -1 : 0))
  return renderSelectedLabel
    ? options?.map((option) => ({ ...option, showOnSelected: renderSelectedLabel(option, options) }))
    : options
}

const LanguageSelectorUI = (props) => {
  const {
    languagesState,
    currentLanguage,
    handleChangeLanguage,
    notReload,
    defaultLanguages,
    defaultCurrentLanguage,
    compact,
    renderSelectedLabel
  } = props

  const theme = useTheme()
  const [, t] = useLanguage()
  const [orderState] = useOrder()

  const options = languageOptions(languagesState?.languages, renderSelectedLabel)
  return (
    options?.length > 1
      ? (
      <Select
        size={slotSize(theme, 'header', 'language')}
        aria-label={t('LANGUAGE', 'Language')}
        options={languagesState?.loading ? defaultLanguages : options}
        value={languagesState?.loading ? defaultCurrentLanguage : currentLanguage}
        onChange={handleChangeLanguage}
        disabled={orderState.loading && !notReload}
        compact={compact}
      />
        )
      : null
  )
}

export const LanguageSelector = ({ loadingFallback = null, ...props }) => {
  // The controller asks for the languages itself, and the header's one is mounted twice at the start (the width is
  // unknown on the first render, so it moves from the narrow place to the wide one and the first request is cancelled):
  // the list comes from the store the menu and the profile read, which asks once.
  const { loading, languages } = useEnabledLanguages()
  if (loading) return loadingFallback
  if (languages.length === 0) return null
  const DefaultChangeLanguage = () => {}
  const langProps = {
    ...props,
    languages,
    UIComponent: LanguageSelectorUI,
    onChangeLanguage: props.onChangeLanguage || DefaultChangeLanguage,
    defaultLanguages: [{
      content: 'English',
      showOnSelected: 'EN',
      value: 'en'
    }],
    defaultCurrentLanguage: 'en'
  }
  return (
    <LanguageSelectorController {...langProps} />
  )
}
