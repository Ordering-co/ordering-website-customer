/**
 * Whether the project turns on a social login (`google_login_enabled`,
 * `facebook_login_enabled`, `apple_login_enabled`). Login and sign up read it
 * the same way: from the configs (`useConfig`), which are the source of
 * truth; the optimized first load (`useOptimizationLoad().result.configs`) is
 * only an early value, used while the configs do not have the setting yet.
 * The Facebook button also needs a valid app id (`validFacebookAppId`).
 * @param {object} configs `useConfig()` configs
 * @param {object} optimizedConfigs `optimizationLoad.result.configs`, may be absent
 * @param {'google_login_enabled'|'facebook_login_enabled'|'apple_login_enabled'} key
 */
export const isSocialLoginEnabled = (configs, optimizedConfigs, key) => (
  (configs?.[key]?.value ?? optimizedConfigs?.[key]?.value) === '1'
)
