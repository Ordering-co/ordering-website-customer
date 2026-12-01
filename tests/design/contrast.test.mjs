// The contrast guard of both modes (scripts/design/contrast-guard.mjs, part of `pnpm design:check`).
import assert from 'node:assert/strict'
import test from 'node:test'
import { loadThemes, report, TEST_THEMES, unbuilt } from '../../scripts/design/contrast-guard.mjs'

const { THEME_ENVELOPES, buildAppTheme } = await loadThemes()

const run = (themes) => {
  const lines = []
  const log = { log: (line) => lines.push(line), error: (line) => lines.push(line) }
  return { code: report(themes, log), output: lines.join('\n') }
}

test('every test theme passes AA in light and in dark', () => {
  const themes = Object.fromEntries(TEST_THEMES.map((name) => [name, buildAppTheme(null, THEME_ENVELOPES[name])]))
  const { code, output } = run(themes)
  assert.equal(code, 0, output)
  assert.match(output, /5 themes pass AA in light, 5 in dark/)
})

test('a theme whose dark mode cannot be read fails the guard', () => {
  const { values } = THEME_ENVELOPES.cafe
  const broken = buildAppTheme(null, { version: 2, values: { ...values, modes: { dark: { color: { text: '#222222', background: '#111111' } } } } })
  const { code, output } = run({ broken })
  assert.equal(code, 1)
  assert.match(output, /broken dark: text \/ background is [\d.]+, needs 4\.5/)
  assert.doesNotMatch(output, /broken light/)
})

test('a test theme that fell back to the defaults is not passed unmeasured', () => {
  const built = { cafe: buildAppTheme(null, THEME_ENVELOPES.cafe) }
  assert.deepEqual(unbuilt(built, THEME_ENVELOPES), [])
  assert.deepEqual(unbuilt({ cafe: buildAppTheme(null, null) }, THEME_ENVELOPES), ['cafe'])
  assert.deepEqual(unbuilt({ cafe: { ...built.cafe, dark: undefined } }, THEME_ENVELOPES), ['cafe'])
})

test('a logo plate where the header ink does not read fails the guard', () => {
  const dim = buildAppTheme(null, { version: 2, values: { components: { header: { base: { background: '#FFFFFF', color: '#CCCCCC' } } } } })
  const { code, output } = run({ dim })
  assert.equal(code, 1)
  assert.match(output, /dim dark: header ink \/ logo plate is [\d.]+, needs 4\.5/)
})

test('a theme whose light colors cannot be read fails the guard', () => {
  const pale = buildAppTheme(null, { version: 2, values: { tokens: { color: { text_muted: '#DDDDDD' } } } })
  const { code, output } = run({ pale })
  assert.equal(code, 1)
  assert.match(output, /pale light: text_muted \/ surface/)
})
