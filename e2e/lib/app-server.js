import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { APP_HOST, APP_PORT } from '../docs/lib/server.cjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

/**
 * The app's Vite dev server, for a spec of e2e/design that drives the real app over the docs fixtures (APP_ORIGIN).
 * playwright.design.config.js has no `webServer` (the playwright.web.config.js one is not there), so the spec starts its own,
 * as submit-state.spec.js does: in `beforeAll`, on APP_PORT (strictPort: it fails if the port is taken and never takes
 * over somebody else's server), closed in `afterAll` with `await server?.close()`. With E2E_REUSE_SERVER=1 it reuses the
 * `pnpm dev` already running on that port (the way the web suite does) and returns null.
 */
export const startAppServer = async () => {
  if (process.env.E2E_REUSE_SERVER === '1') return null
  // `createServer` leaves NODE_ENV=development in the process, and the next spec of this worker that bundles a fixture
  // (e2e/design/bundle.js, a Vite build) would build in development mode (`jsxDEV is not a function`, no `mountScene`):
  // closing the server gives the value back.
  const nodeEnv = process.env.NODE_ENV
  const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: APP_HOST, port: APP_PORT, strictPort: true, open: false } })
  await server.listen()
  const close = server.close.bind(server)
  server.close = async () => {
    await close()
    if (nodeEnv === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = nodeEnv
  }
  return server
}
