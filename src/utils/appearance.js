import { themeAppearance } from './appTheme'

/**
 * The app's way into the mode (light or dark). The script `#appearance-boot` of
 * index.html resolves it before the first paint and owns `<html data-appearance>`,
 * `color-scheme` and `theme-color`; the rules are there. To read the active mode
 * use useDocumentAppearance. Without the script (a server render, a test) these
 * do nothing.
 */
const boot = () => (typeof window === 'undefined' ? undefined : window.__APPEARANCE__)

/** The visitor's choice: `'system'`, `'light'` or `'dark'`. */
export const getAppearancePreference = () => boot()?.getPreference() ?? 'system'

/**
 * Saves the visitor's choice and applies it; anything but `'light'` or `'dark'`
 * is `'system'`. A theme forced to one mode (themeAppearance) keeps its mode.
 */
export const setAppearancePreference = (preference) => boot()?.setPreference(preference)

/** Applies the appearance and the page colors of a built theme (buildAppTheme). */
export const applyThemeAppearance = (theme) => boot()?.setTheme({
  appearance: themeAppearance(theme),
  light: theme.values.tokens.color.background,
  dark: theme.dark?.values.tokens.color.background
})
