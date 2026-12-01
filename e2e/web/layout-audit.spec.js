import { expect, test } from '@playwright/test'
import { auditLayout } from '../lib/layout-audit.js'

// The layout audit (e2e/lib/layout-audit.js) is a gate that other specs rely on, so it is shown red here: a page built
// with the defects it must find (the label that runs past its button, two neighbors that cross, a clipped text, an icon
// off its label's line, a page that scrolls sideways) and a clean page it must leave alone.
const CLEAN = `
  <style>body{font:16px/24px sans-serif;margin:0}.row{display:flex;gap:8px;padding:8px}
  button{display:inline-flex;align-items:center;gap:8px;padding:8px 16px;border:1px solid #000}
  .ell{width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .scroller{width:120px;overflow-x:auto;white-space:nowrap}
  .badge{position:relative;display:inline-block;width:24px;height:24px}.badge i{position:absolute;top:-4px;right:-4px;width:12px;height:12px}</style>
  <div class="row"><button><svg width="16" height="16"></svg>Go to store</button><button>Call</button>
  <p class="ell">A long text that is cut on purpose with an ellipsis</p><div class="scroller">scrolling text that is wider than its box on purpose</div>
  <span class="badge"><svg width="24" height="24"></svg><i></i></span></div>`
const BROKEN = `
  <style>body{font:16px/24px sans-serif;margin:0}.row{display:flex;gap:8px;padding:8px}
  button{display:inline-flex;align-items:center;gap:8px;width:90px;height:40px;border:1px solid #000;white-space:nowrap}
  .cut{width:60px;overflow:hidden;white-space:nowrap}
  .wide{width:2000px;height:4px;background:#000}</style>
  <div class="row"><button><svg width="16" height="16"></svg>Go to the store</button><button>Message the store</button>
  <p class="cut">Clipped with no dots</p></div>
  <div class="wide"></div>`

test('the audit leaves a clean page alone', async ({ page }) => {
  await page.setContent(CLEAN)
  expect(await auditLayout(page)).toEqual([])
})

test('the audit finds the label that runs past its button, what it crosses, the clipped text and the sideways scroll', async ({ page }) => {
  await page.setContent(BROKEN)
  const kinds = (await auditLayout(page)).map((d) => d.kind)
  for (const kind of ['text-spills', 'overlap', 'text-cut', 'page-scrolls-x']) expect(kinds, kind).toContain(kind)
})

test('the audit finds an icon that is off the line of its one-line label, and not one that is on it', async ({ page }) => {
  const control = (margin) => `<button style="display:inline-flex;align-items:flex-start;gap:8px;font:16px/24px sans-serif"><svg width="16" height="16" style="margin-top:${margin}px"></svg>One line</button>`
  await page.setContent(control(4))
  expect(await auditLayout(page)).toEqual([])
  await page.setContent(control(20))
  expect((await auditLayout(page)).map((d) => d.kind)).toContain('icon-misaligned')
})
