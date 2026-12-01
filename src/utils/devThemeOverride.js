/**
 * The override of this page in dev: `window.__DEV_THEME_OVERRIDE__` plus `?dev_franchise_home=<value>`, which wins, so each
 * franchise home can be seen without restarting the server. Only reached behind `import.meta.env.DEV` (appTheme.js).
 */
export const devThemeOverride = () => {
  if (typeof window === 'undefined') return undefined
  const home = new URLSearchParams(window.location?.search || '').get('dev_franchise_home')
  const base = window.__DEV_THEME_OVERRIDE__
  return home ? { ...base, 'components.landing.base.franchise_home': home } : base
}

/**
 * Dev-only theme override: `DEV_THEME_OVERRIDE` (`.env.local`) is a JSON of dotted paths of
 * `theme.values` to values, e.g. `{"components.landing.base.franchise_home":"editorial"}`; the dev
 * server (vite.config.js `dev-theme-override`) puts it in `window.__DEV_THEME_OVERRIDE__`.
 * buildAppTheme applies it to the site's values before the engine completes them, behind
 * `import.meta.env.DEV`: the build drops this module with that branch.
 *
 * @param {object} [values] the site theme's values (`envelope.values`), not changed
 * @param {object} [override] dotted path -> value
 * @returns {object|undefined} `values` with each path set (a copy of the branches it touches)
 */
export const applyDevThemeOverride = (values, override = devThemeOverride()) => {
  const entries = override && typeof override === 'object' ? Object.entries(override) : []
  if (!entries.length) return values
  const result = { ...values }
  entries.forEach(([path, value]) => {
    const keys = path.split('.')
    const last = keys.pop()
    let node = result
    keys.forEach((key) => {
      node[key] = { ...(node[key] && typeof node[key] === 'object' ? node[key] : {}) }
      node = node[key]
    })
    node[last] = value
  })
  return result
}
