import React, { useEffect, useLayoutEffect, useRef } from 'react'
import styled, { useTheme } from 'styled-components'
import { bottomNavRoom } from '~ui/src/components/NavigationBar/styles'

// no layout effect where there is no layout (the server's render)
const useBeforePaint = typeof document === 'undefined' ? useEffect : useLayoutEffect

/**
 * Paints `ref`'s element as the footer above it (the nearest previous `footer`): the page's color under a footer of another one
 * reads as a stripe.
 */
export const useFooterColor = (ref) => {
  const theme = useTheme()
  useBeforePaint(() => {
    let footer = ref.current?.previousElementSibling
    while (footer && !footer.matches('footer')) footer = footer.previousElementSibling
    if (footer) ref.current.style.background = getComputedStyle(footer).backgroundColor
  }, [theme])
}

// The room App.js leaves below the page for the bottom navigation (a margin, below 576px) is part of the footer: this block
// is as tall as that room and its own margin takes it back, so it paints there without making the page taller.
const Bleed = styled.div`
  display: none;
  @media (width < 576px) {
    display: block;
    height: ${({ theme }) => bottomNavRoom(theme)}px;
    margin-bottom: -${({ theme }) => bottomNavRoom(theme)}px;
  }
`

/** The footer's color under the footer, in the room the bottom navigation covers on a phone. */
export const FooterBleed = () => {
  const ref = useRef(null)
  useFooterColor(ref)
  return <Bleed ref={ref} aria-hidden='true' />
}
