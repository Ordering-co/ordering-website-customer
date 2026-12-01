import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

/* owner (CMS) HTML is painted only after cleanCmsHtml. Every `dangerouslySetInnerHTML` of src/
   must clean its HTML in place, or be one of these, whose HTML is already cleaned before it gets there. */
const CLEANED_UPSTREAM = {
  'src/ui/src/components/Cms/layouts/DocumentCms.js': 'useCmsPage cleans page.html',
  'src/ui/src/components/Cms/layouts/ReadingCms.js': 'useCmsPage cleans page.html',
  'src/ui/src/components/HelpStaticPage/index.js': 'useHelpTopics cleans state.html',
  'src/ui/src/components/Faq/index.js': 'JSON-LD built by the app (scriptJson), not HTML',
  'src/pages/Landing/templates/daypart/App.jsx': 'QR SVG built by the app (qrcode-generator) from the site origin + /app, not owner HTML'
}

const ROOT = path.resolve(__dirname, '../..')
const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const full = path.join(dir, name)
  if (name === '@' || name === '__tests__' || name === 'node_modules') return []
  return statSync(full).isDirectory() ? walk(full) : /\.jsx?$/.test(name) ? [full] : []
})

describe('owner HTML is always cleaned', () => {
  it('every dangerouslySetInnerHTML goes through cleanCmsHtml', () => {
    const offenders = []
    for (const file of walk(path.join(ROOT, 'src'))) {
      const rel = path.relative(ROOT, file)
      const source = readFileSync(file, 'utf8')
      const re = /dangerouslySetInnerHTML=\{\{([\s\S]*?)\}\}/g
      let m
      while ((m = re.exec(source))) {
        if (!CLEANED_UPSTREAM[rel] && !/__html:\s*cleanCmsHtml\(/.test(m[1])) offenders.push(rel)
      }
    }
    expect(offenders).toEqual([])
  })
})
