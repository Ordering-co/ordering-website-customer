import React from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useAppearancePreference } from '~ui/hooks/useDocumentAppearance'
// from Radio.jsx, not Checkbox.jsx: the footer is in the entry chunk
import { Radio, RadioGroup } from '~ui/src/design-system/components/Radio'
import { setAppearancePreference } from '~/utils/appearance'
import { themeAppearance } from '~/utils/appTheme'
import { Container } from './styles'

/**
 * The visitor's choice of mode: system, light or dark. Nothing on a theme
 * forced to one mode (`components.theme.base.appearance`). A server render
 * marks no option: only the visitor's browser knows the choice.
 */
export const AppearanceToggle = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const preference = useAppearancePreference()

  if (themeAppearance(theme) !== 'both') return null

  const options = [
    ['system', t('APPEARANCE_SYSTEM', 'System')],
    ['light', t('APPEARANCE_LIGHT', 'Light')],
    ['dark', t('APPEARANCE_DARK', 'Dark')]
  ]

  return (
    <Container data-doc-section='appearance-toggle'>
      {/* quiet: the Container takes the bar's box away (the footer's own background and a thin line); the chosen mode keeps the pill's accent */}
      <RadioGroup
        segmented
        variant='pill'
        size='sm'
        aria-label={t('APPEARANCE', 'Appearance')}
        value={preference}
        onValueChange={setAppearancePreference}
      >
        {/* the tab stop is the checked one: Base UI sets it on mount and after that only follows
            the focus, and here the other toggle changes the choice too */}
        {options.map(([value, label]) => (
          <Radio key={value} appearance='segment' value={value} label={label} tabIndex={preference === value ? 0 : -1} />
        ))}
      </RadioGroup>
    </Container>
  )
}
