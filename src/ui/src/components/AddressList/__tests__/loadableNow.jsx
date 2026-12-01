import React from 'react'

/* The app loads the designs of the address list on demand (`@loadable/component`), which setupTests replaces with a
   component that draws nothing while its loader is pending. A test of the designs swaps in this one:
     vi.mock('@loadable/component', async () => ({ default: (await import('<path>/AddressList/__tests__/loadableNow')).loadableNow }))
   and, when the list's module is already imported, `beforeAll(() => whenLoaded())`. Each loader is the real dynamic import
   of the real module; the component draws it once it has loaded, also if that happens after it first rendered. */
const pending = []

export const loadableNow = (loader) => {
  const state = { Component: null, listeners: new Set() }
  pending.push(Promise.resolve(loader()).then((loaded) => {
    state.Component = loaded.default || loaded
    state.listeners.forEach((listener) => listener())
  }))
  return (props) => {
    const [, update] = React.useState(0)
    React.useEffect(() => {
      const listener = () => update((count) => count + 1)
      if (state.Component) listener()
      else state.listeners.add(listener)
      return () => state.listeners.delete(listener)
    }, [])
    return state.Component ? <state.Component {...props} /> : null
  }
}

export const whenLoaded = () => Promise.all(pending)
