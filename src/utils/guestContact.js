/**
 * The contact a guest saved. The API keeps a guest's email and phone in
 * `guest_email` / `guest_cellphone` and leaves `email` / `cellphone` empty; a
 * row that predates that (or an account) has them in `email` / `cellphone`.
 * The alias is read first, the canonical field is the fallback, and an empty
 * alias counts as missing so it never hides the fallback.
 */
export const guestEmail = (user) => user?.guest_email || user?.email || ''

export const guestCellphone = (user) => user?.guest_cellphone || user?.cellphone || ''

/** The user's contact as `{ email, cellphone }`. */
export const guestContact = (user) => ({ email: guestEmail(user), cellphone: guestCellphone(user) })
