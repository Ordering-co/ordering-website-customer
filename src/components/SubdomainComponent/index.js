import { cloneElement, useEffect, useState } from 'react'
import settings from '../../config'
import { PROJECT_NOT_FOUND_REDIRECT_URL } from '../../utils/vendorLinks'
import {
  resolveBootstrapProject,
  resolveCurrentLookupProject
} from './resolveBootstrapProject'

// This is the root bootstrap component: blocked storage (even reading `window.localStorage`
// throws) must not brick the whole app at boot.
const readStored = (key) => {
  try {
    return window.localStorage.getItem(key)
  } catch (_) {
    return null
  }
}

// Runs on every render: nor may a corrupt/non-JSON "language" value throw.
const readStoredLanguage = () => {
  try {
    return JSON.parse(readStored('language'))
  } catch (_) {
    return null
  }
}

export const SubdomainComponent = (props) => {
  const hostname = window.location.hostname
  const _language = readStoredLanguage()

  // The Cloudflare worker already resolves the real project server-side
  // (validateProjectViaCurrent) and injects it via window.__CONFIG__. When
  // present, trust it: re-deriving from the hostname yields '_' on hosts that
  // don't match the project domain (e.g. localhost previews) and triggers the
  // project-error redirect, plus a redundant /current round trip on boot.
  const workerResolvedProject = window.__CONFIG__?.project || null

  const [project, setProject] = useState(() => resolveBootstrapProject({
    workerProject: workerResolvedProject,
    hostname,
    settings,
    storedProject: readStored('project')
  }))
  const [localLanguage] = useState(settings?.use_project_domain ? _language?.code : settings.api.language)

  useEffect(() => {
    const getProjectStatus = async () => {
      const { url, language, version } = settings.api
      const lookupProject = resolveCurrentLookupProject({
        hostname,
        settings,
        storedProject: readStored('project')
      })

      try {
        const response = await fetch(`${url}/${version}/${language}/${lookupProject}/current`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json'
          }
        })

        const { error, result } = await response.json()

        const nextProject = !error ? result?.code : settings?.project
        if (error) {
          window.open(PROJECT_NOT_FOUND_REDIRECT_URL, '_self')
        }
        setProject(nextProject)
      } catch (error) {
        setProject(lookupProject ?? settings?.project)
      }
    }

    if (settings?.use_project_domain && !workerResolvedProject) {
      getProjectStatus()
    }
  }, [])

  return (
    cloneElement(props.children, {
      settings: {
        ...settings,
        api: {
          ...settings.api,
          language: localLanguage
        },
        project
      }
    })
  )
}
