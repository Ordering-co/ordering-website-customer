import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'

// The theme with the profile's classic design (One form); the schema's default is the account sheet (`record`)
export const classicProfileTheme = (mutate = (values) => values) => themeWithValues((values) => {
  values.components.profile.base.template = 'classic'
  return mutate(values)
})

// The theme with the account sheet
export const recordProfileTheme = (mutate = (values) => values) => themeWithValues((values) => {
  values.components.profile.base.template = 'record'
  return mutate(values)
})
