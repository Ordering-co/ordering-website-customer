import React from 'react'
import { createRoot } from 'react-dom/client'
import { Tabs, TabsList, TabsTrigger } from '~ui/src/design-system/components/Tabs'
import { Count } from '~ui/src/components/Favorite/favoritesStyles'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { buildAppTheme } from '~/utils/appTheme'
import { THEMES } from '~ui/src/design-system/preview/themes'

// Favorites' tab bar as ClassicFavorites renders it (Tabs, TabsList and a TabsTrigger with the label and its Count)
window.mountFavoriteTabs = ({ themeId = 'defaults', names = ['Businesses', 'Products', 'Orders'], selected = 0 } = {}) => {
  const { theme } = THEMES.find(({ id }) => id === themeId)
  const Bar = () => {
    const [current, setCurrent] = React.useState(names[selected])
    return (
      <main style={{ padding: '0 20px' }}>
        <Tabs value={current} onValueChange={setCurrent}>
          <TabsList aria-label='Kinds of favorites'>
            {names.map((name) => (
              <TabsTrigger key={name} value={name} data-doc-control='favorites-tab'>
                <span>{name}</span>
                <Count>12</Count>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </main>
    )
  }
  createRoot(document.body.appendChild(document.createElement('div'))).render(
    <ThemeProvider theme={buildAppTheme(null, { version: 2, values: structuredClone(theme.values) })}><Bar /></ThemeProvider>
  )
}
