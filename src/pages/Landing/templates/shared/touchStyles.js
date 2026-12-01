import { css } from 'styled-components'

/**
 * The touch target of a small link or button that is not the base Button (which has it): the box keeps its size and an invisible
 * layer around it reaches 44 px each way. Put it in the rules of the element (it must be the one that is `position`ed: it takes
 * `relative`).
 */
export const touchTarget = css`
  position: relative;
  &::after {
    content: '';
    position: absolute;
    left: 50%;
    top: 50%;
    width: 100%;
    height: 100%;
    /* touch-target */ min-inline-size: 44px;
    /* touch-target */ min-block-size: 44px;
    transform: translate(-50%, -50%);
  }
`
