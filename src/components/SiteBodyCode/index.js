import { useEffect } from 'react'
import parse from 'html-react-parser'
import { thirdPartyCode } from '../../utils/siteTracking'

// Mounted after consent by App. Keep the parser and tracking plan out of the entry chunk.
export const SiteBodyCode = ({ theme }) => {
  const { body: html } = thirdPartyCode(theme)

  useEffect(() => {
    if (!html) return

    if (document.getElementById('third-party-body-scripts-loaded')) return

    const tempDiv = document.createElement('div')
    tempDiv.innerHTML = html

    const scripts = tempDiv.querySelectorAll('script')
    scripts.forEach(script => {
      const newScript = document.createElement('script')
      if (script.src) {
        newScript.src = script.src
      } else {
        newScript.innerHTML = script.innerHTML
      }
      if (script.type) {
        newScript.type = script.type
      }
      document.body.appendChild(newScript)
    })

    const marker = document.createElement('div')
    marker.id = 'third-party-body-scripts-loaded'
    marker.style.display = 'none'
    document.body.appendChild(marker)
  }, [html])

  if (!html) return null
  return parse(html, {
    // The effect is the execution path for the configured scripts.
    replace: (domNode) => (domNode.name === 'script' ? null : undefined)
  })
}

export default SiteBodyCode
