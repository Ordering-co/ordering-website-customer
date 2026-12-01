// Anonymous /profile/invite (QA 8.9): send the guest to the same home as the
// other profile routes, with state that means "open login and come back here".
export const INVITE_AND_EARN_PATH = '/profile/invite'

export const inviteLoginLocation = (pathname) => ({
  pathname,
  state: { openLoginReturn: INVITE_AND_EARN_PATH }
})

/**
 * What the mounted header does with that state.
 * `login` — guest: open the login modal.
 * `return` — auth just became true: go to Invite and earn once.
 * `stay` — already on the page (a signed-in user is not sent away).
 * `none` — this navigation is not that handoff.
 */
export const inviteLoginHandoff = ({ state, auth, pathname }) => {
  if (state?.openLoginReturn !== INVITE_AND_EARN_PATH) return 'none'
  if (pathname === INVITE_AND_EARN_PATH) return 'stay'
  if (auth) return 'return'
  return 'login'
}
