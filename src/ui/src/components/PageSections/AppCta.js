import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { APP_PATH } from './appPath'
import { Cta } from './Cta'
import { sectionText } from './text'

export { APP_PATH }

/** "Get the app": a band with a button to `/app`. */
export const AppCta = ({ section }) => {
  const [, t] = useLanguage()
  const { title, label } = sectionText(section)
  return <Cta section={section} type='app_cta' title={title} label={label || t('CUSTOM_PAGE_GET_APP', 'Get the app')} href={APP_PATH} />
}
