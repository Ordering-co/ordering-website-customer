import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

let fixture
test.beforeAll(async () => {
  test.setTimeout(180000)
  fixture = await bundleFixture('e2e/design/signup-width.fixture.jsx')
})

for (const theme of ['defaults', 'grill']) {
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    test(`V05: the registration submit fills the form · ${theme} ${width}`, async ({ page }) => {
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.setViewportSize({ width, height })
      await page.route(/^https?:/, route => route.abort())
      await page.setContent('<!doctype html><html><body></body></html>')
      await page.addStyleTag({ content: fixture.css })
      await page.addScriptTag({ content: fixture.js })
      await page.evaluate(id => window.mountSignup(id), theme)
      const submit = page.getByRole('button', { name: 'Create an account' })
      await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible()
      expect(errors).toEqual([])
      await expect(submit).toBeVisible()
      const geometry = await submit.evaluate(button => {
        const action = button.getBoundingClientRect()
        const form = button.form.getBoundingClientRect()
        return { start: Math.abs(action.left - form.left), end: Math.abs(form.right - action.right) }
      })
      expect(geometry.start).toBeLessThanOrEqual(1)
      expect(geometry.end).toBeLessThanOrEqual(1)
    })
  }
}
