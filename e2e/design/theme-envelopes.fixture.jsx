// The raw v2 envelopes of the test themes (`defaults`, `grill`, `cafe`: what the API sends as a store's theme), for a spec
// that boots the whole app and needs the store's theme as its first load (e2e/web/checkout-skeleton.spec.js). The
// spec bundles this file, runs it in a blank page and reads `window.__ENVELOPES`.
// (a stylesheet, because the bundler of the specs returns a script and a sheet)
import 'react-loading-skeleton/dist/skeleton.css'
import { THEME_ENVELOPES } from '~ui/src/design-system/preview/themes'

window.__ENVELOPES = THEME_ENVELOPES
