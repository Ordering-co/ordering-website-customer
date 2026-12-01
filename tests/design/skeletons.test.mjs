// every design the builder offers has the loading skeleton of its own (rule: docs/THEMING.md, "Loading
// skeletons follow the selected design"). The live check reads product.schema.json against scripts/design/skeletons.json;
// the calibration proves the check fails when a design has no skeleton, so it can not pass by saying nothing.
import assert from 'node:assert/strict'
import test from 'node:test'
import { designOptions, pendingSkeletons, readRegistry, readSchema, skeletonProblems } from '../../scripts/design/skeletons.mjs'

const schema = readSchema()
const registry = readRegistry()
const clone = (value) => JSON.parse(JSON.stringify(value))

// A schema where a store page offers one more design than the registry knows
const withNewValue = (option, value) => {
  const copy = clone(schema)
  const walk = (node, trail) => {
    if (!node || typeof node !== 'object') return
    if (trail.join('.') === option) node.$extensions['co.ordering'].options.push(value)
    for (const [key, child] of Object.entries(node)) if (key !== '$extensions') walk(child, [...trail, key])
  }
  walk(copy, [])
  return copy
}

test('every design of the schema has a skeleton or a declared reason', () => {
  assert.deepEqual(skeletonProblems({ schema, registry }), [])
})

test('the inventory finds the pages with eligible designs', () => {
  const options = designOptions(schema)
  assert.deepEqual(options['components.store_page.base.template'].toSorted(), ['classic', 'menu_index', 'menu_index_no_cart', 'showcase'])
  assert.deepEqual(options['components.business_listing_page.base.layout'].toSorted(), ['grid', 'list', 'showcase'])
  for (const option of ['components.order_details.base.template', 'components.checkout.base.template', 'components.landing.base.template', 'components.home_hero.base.template']) {
    assert.ok(option in options, `${option} is a design option`)
  }
})

test('a design added to a page whose skeleton is pending fails: it has neither a skeleton nor a reason', () => {
  // a page with no skeleton yet (every design of it pending), as the registry has it while a page is still to do
  const pending = clone(registry)
  const values = designOptions(schema)['components.checkout.base.template']
  pending.pages['components.checkout.base.template'] = { page: 'Checkout', pending: Object.fromEntries(values.map((value) => [value, 'not done yet'])) }
  assert.deepEqual(skeletonProblems({ schema, registry: pending }), [])
  const problems = skeletonProblems({ schema: withNewValue('components.checkout.base.template', 'wall'), registry: pending })
  assert.match(problems.join('\n'), /components\.checkout\.base\.template: its page names no skeleton file/)
})

test('a design added to a page with skeletons is drawn by its spec, which reads the schema', () => {
  // the spec asks designValues(<option>) for its cases, so the new value fails there until its skeleton exists
  assert.deepEqual(skeletonProblems({ schema: withNewValue('components.store_page.base.template', 'wall'), registry }), [])
  assert.ok(designOptions(withNewValue('components.store_page.base.template', 'wall'))['components.store_page.base.template'].includes('wall'))
})

test('a page with a new design option and no entry fails', () => {
  const copy = clone(schema)
  copy.components.cart_page = { base: { template: { $type: 'option', $value: 'a', $extensions: { 'co.ordering': { options: ['a', 'b'] }, 'co.ordering.editor': { control: 'cards' } } } } }
  const problems = skeletonProblems({ schema: copy, registry })
  assert.equal(problems.length, 1)
  assert.match(problems[0], /components\.cart_page\.base\.template \(a, b\) is a design the builder offers and has no skeleton/)
})

test('a registry entry that points nowhere fails', () => {
  const stale = clone(registry)
  stale.pages['components.removed.base.template'] = { page: 'Gone', pending: { a: 'x' } }
  stale.pages['components.store_page.base.template'].skeleton = 'src/ui/src/components/RenderProductsLayout/NoSuchSkeleton.js'
  const problems = skeletonProblems({ schema, registry: stale }).join('\n')
  assert.match(problems, /components\.removed\.base\.template is in scripts\/design\/skeletons\.json and is not a `cards` option/)
  assert.match(problems, /the skeleton file src\/ui\/src\/components\/RenderProductsLayout\/NoSuchSkeleton\.js does not exist/)
  const noSpec = clone(registry)
  noSpec.pages['components.store_page.base.template'].spec = 'e2e/design/no-such.spec.js'
  assert.match(skeletonProblems({ schema, registry: noSpec }).join('\n'), /the spec e2e\/design\/no-such\.spec\.js does not exist/)
})

test('an exempt design needs its reason, names a value of the schema and is not also pending', () => {
  const exempt = clone(registry)
  exempt.pages['components.account_invite.base.flow'] = { page: 'Invite', exempt: { signup_form: ' ', in_window: 'it opens over a loaded page', gone: 'x' }, pending: { in_window: 'x' } }
  const problems = skeletonProblems({ schema, registry: exempt }).join('\n')
  assert.match(problems, /"signup_form" is exempt without a reason/)
  assert.match(problems, /exempt "gone" is not a value of the schema/)
  assert.match(problems, /"in_window" is both pending and exempt/)
})

test('a page whose designs are all exempt needs no skeleton file nor spec', () => {
  const all = clone(registry)
  all.pages['components.account_invite.base.flow'] = { page: 'Invite', exempt: { signup_form: 'a reason', in_window: 'a reason' } }
  assert.deepEqual(skeletonProblems({ schema, registry: all }), [])
})

test('a spec that does not draw the values of the schema fails', () => {
  const wrong = clone(registry)
  wrong.pages['components.store_page.base.template'].spec = 'e2e/design/store-page.spec.js'
  assert.match(skeletonProblems({ schema, registry: wrong }).join('\n'), /does not draw the values of components\.store_page\.base\.template/)
})

test('an ignored option needs its reason', () => {
  const blank = clone(registry)
  blank.ignored['components.tabs.base.variant'] = ' '
  assert.match(skeletonProblems({ schema, registry: blank }).join('\n'), /components\.tabs\.base\.variant is ignored without a reason/)
})

test('the designs still pending are declared, with a reason', () => {
  const pending = pendingSkeletons(registry)
  for (const { option, value, reason } of pending) assert.ok(reason.trim(), `${option} ${value}`)
  console.log(`skeletons exempt: ${Object.entries(registry.pages).flatMap(([option, page]) => Object.keys(page.exempt ?? {}).map((value) => `${option}=${value}`)).join(', ') || 'none'}`)
  console.log(`skeletons pending: ${pending.map(({ option, value }) => `${option}=${value}`).join(', ') || 'none'}`)
})
