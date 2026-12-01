import React from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { HeaderIcon } from '~ui/src/components/Icon/headerGlyphs'
import { ComponentScope } from '~ui/src/styles/ComponentScope'
import { slotButtonOptions } from '~/utils/themeGroups'
import { SIDEBAR_MENU_ID } from './menuId'

const DEFAULT_LOOK = { color: 'neutral', appearance: 'ghost', size: 'md' }

export const MenuToggle = React.forwardRef(({ open = false, disabled, onClick }, ref) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  return (
    <ComponentScope group='header'>
      <Button
        {...slotButtonOptions(theme, 'header', 'menu_toggle', DEFAULT_LOOK)}
        shape='icon'
        ref={ref}
        disabled={disabled}
        aria-label={t('OPEN_SIDEBAR_MENU', 'Open menu')}
        aria-expanded={open}
        aria-controls={disabled ? undefined : SIDEBAR_MENU_ID}
        onClick={onClick}
      >
        <HeaderIcon name='menuBars' />
      </Button>
    </ComponentScope>
  )
})
MenuToggle.displayName = 'MenuToggle'
