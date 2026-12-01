import { test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

let fixture
test.beforeAll(async () => { fixture = await bundleFixture('e2e/design/button-review.fixture.jsx') })

export const mount = async (page, options, width = 390) => {
  await page.setViewportSize({ width, height: 900 })
  await page.setContent('<html><body></body></html>')
  await page.addStyleTag({ content: fixture.css })
  await page.addScriptTag({ content: fixture.js })
  await page.evaluate(options => window.mountButtonReview(options), options)
}
