import { useEffect } from 'react'

// The email and the phone a person typed travel with them between sign in, sign up and password recovery :
// the form they leave hands them to the one they open. It lives only while one of the three is on screen; once the
// window closes it is forgotten (the next opening starts empty).
let draft = { email: '', phone: '' }
let mounted = 0
let forget = null
// A form that opens the next one may mount it later than the same tick: Header and the others load SignUpForm and
// ForgotPasswordForm as lazy chunks, so the window can sit empty while the chunk arrives. The draft waits for it.
const FORGET_AFTER_MS = 3000

/**
 * The saved `{ email, phone }` and the way to save one of them. Call it once per form: it keeps the draft alive while
 * the form is mounted. A form swapped for another one in the same commit keeps it (the next one mounts before the
 * pending clean-up runs); the last one to leave empties it.
 */
export const useAuthDraft = () => {
  // read before the effect: the form that mounts reads what the previous one left
  const saved = { ...draft }
  useEffect(() => {
    mounted += 1
    clearTimeout(forget)
    return () => {
      mounted -= 1
      if (!mounted) forget = setTimeout(() => { draft = { email: '', phone: '' } }, FORGET_AFTER_MS)
    }
  }, [])
  const save = (field, value) => { draft = { ...draft, [field]: value || '' } }
  return { saved, save }
}
