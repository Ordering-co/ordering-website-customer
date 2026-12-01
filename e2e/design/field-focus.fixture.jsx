// implementation notes / the text fields of the design system as a person meets them: the box around an
// SDK's iframe (SdkField), and two Inputs stacked in the 8px gap a compact theme leaves.
import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEME_ENVELOPES } from '~ui/src/design-system/preview/themes'
import { buildAppTheme } from '~/utils/appTheme'
import { SdkField } from '~ui/src/design-system/components/SdkField'
import { Input } from '~ui/src/design-system/components/Input'

// `compact`: components.input.sizes.md.height 28 (the theme paints the field lower than the touch minimum);
// `focusBorder`: the theme's own border for the focus state, the indicator then.
const themed = ({ themeId, compact, focusBorder }) => {
  const envelope = structuredClone(THEME_ENVELOPES[themeId])
  envelope.values.components ??= {}
  envelope.values.components.input ??= {}
  if (compact) {
    envelope.values.components.input.sizes ??= {}
    envelope.values.components.input.sizes.md = { ...envelope.values.components.input.sizes.md, height: 28 }
  }
  if (focusBorder) {
    const variants = (envelope.values.components.input.variants ??= {})
    variants.default ??= {}
    variants.default.states ??= {}
    variants.default.states.focus = { border: { width: 2, color: '#0044AA', style: 'solid' } }
  }
  return buildAppTheme(null, envelope)
}

// What Stripe's element does: an iframe of its own that reports its focus and blur to the page through the
// `onFocus` and `onBlur` it was given (the page itself gets no focus event from it, and in Safari no `:focus-within`).
const MockSdk = ({ onFocus, onBlur, ...props }) => {
  const handlers = React.useRef({})
  handlers.current = { onFocus, onBlur }
  return (
    <iframe
      {...props}
      srcDoc='<input aria-label="Card number" style="width:100%;border:0;outline:0" />'
      onLoad={(event) => {
        const input = event.currentTarget.contentDocument.querySelector('input')
        input.addEventListener('focus', () => handlers.current.onFocus?.())
        input.addEventListener('blur', () => handlers.current.onBlur?.())
      }}
    />
  )
}

const Scene = ({ scene, invalid }) => (scene === 'sdk'
  ? (
    <div style={{ padding: 24 }}>
      <button type='button' id='before'>Before</button>
      <SdkField label='Card' invalid={invalid} error={invalid ? 'Incomplete card' : undefined}>
        <MockSdk title='Card number' style={{ border: 0, width: '100%', height: 24 }} />
      </SdkField>
    </div>
    )
  : (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'grid', gap: 8 }}>
        <Input id='tight-1' aria-label='Compact A' />
        <Input id='tight-2' aria-label='Compact B' />
      </div>
    </div>
    ))

window.mountField = ({ scene, themeId = 'defaults', invalid = false, compact = false, focusBorder = false }) => {
  createRoot(document.body.appendChild(document.createElement('main'))).render(
    <ThemeProvider theme={themed({ themeId, compact, focusBorder })}><Scene scene={scene} invalid={invalid} /></ThemeProvider>
  )
}
