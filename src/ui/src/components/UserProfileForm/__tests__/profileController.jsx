import React, { useState } from 'react'
import { useSession } from '~components/contexts/SessionContext'

// A stand-in for the profile's controller (`~components/components/UserFormDetails` of the submodule) that behaves as it
// does where the design depends on it: the edits accumulate in `formState.changes`, a save sends them all and, when it
// goes well, clears them, puts them in the session's user and (unless asked not to) toggles the edit mode. The UI over it
// is the real one.
export const controller = { saves: [], fail: false, photoSaves: 0 }
export const resetController = () => { controller.saves = []; controller.fail = false; controller.photoSaves = 0 }

export const checkoutFields = (overrides = {}) => ({
  name: { code: 'name', name: 'Name', type: 'text', enabled: true, required: true, ...overrides.name },
  middle_name: { code: 'middle_name', name: 'Middle name', type: 'text', enabled: true, required: false, ...overrides.middle_name },
  lastname: { code: 'lastname', name: 'Last name', type: 'text', enabled: true, required: true, ...overrides.lastname },
  second_lastname: { code: 'second_lastname', name: 'Second last name', type: 'text', enabled: true, required: false },
  email: { code: 'email', name: 'Email', type: 'email', enabled: true, required: false, ...overrides.email },
  cellphone: { code: 'cellphone', name: 'Phone', type: 'text', enabled: true, required: true, ...overrides.cellphone },
  birthdate: { code: 'birthdate', name: 'Birthdate', type: 'text', enabled: false, required: false, ...overrides.birthdate }
})

export const UserFormDetails = ({ UIComponent, validation, ...rest }) => {
  const [{ user }] = useSession()
  const [isEdit, setIsEdit] = useState(false)
  const [formState, setFormState] = useState({ loading: false, changes: {}, result: { error: false } })
  const fields = validation || checkoutFields()
  const validationFields = { loading: false, fields: { checkout: fields } }

  const handleChangeInput = (event, isMany) => {
    const changes = isMany
      ? Object.values(event).reduce((all, item) => ({ ...all, [item.name]: item.value }), {})
      : { [event.target.name]: event.target.value }
    setFormState((state) => ({ ...state, changes: { ...state.changes, ...changes } }))
  }

  const handleButtonUpdateClick = async (changes, isImage, image, options = {}) => {
    // as the real one: an image request sends the photo alone, and the other edits stay
    const sent = isImage ? { photo: image || formState.changes.photo } : { ...formState.changes, ...(changes ?? {}) }
    setFormState({ ...formState, loading: true })
    await Promise.resolve()
    controller.saves.push(sent)
    if (isImage) controller.photoSaves += 1
    if (controller.fail) {
      setFormState({ ...formState, changes: formState.changes, result: { error: true, result: ['No'] }, loading: false })
      return
    }
    Object.assign(user, sent)
    const { photo, ...rest } = formState.changes
    setFormState({ ...formState, changes: isImage ? rest : {}, result: { error: false, result: { ...user } }, loading: false })
    // and the real one leaves the edit mode after a save unless it is asked not to
    if (!image && !options.dontToggleEditMode) setIsEdit(!isEdit)
  }

  return (
    <UIComponent
      isEdit={isEdit}
      formState={formState}
      validationFields={validationFields}
      showField={(code) => !!fields[code]?.enabled}
      isRequiredField={(code) => !!(fields[code]?.enabled && fields[code]?.required)}
      setFormState={setFormState}
      cleanFormState={(values) => setFormState((state) => ({ ...state, ...values }))}
      handleChangeInput={handleChangeInput}
      handleButtonUpdateClick={handleButtonUpdateClick}
      handlechangeImage={(file) => setFormState((state) => ({ ...state, changes: { ...state.changes, photo: `data:${file.name}` } }))}
      handleChangeNotifications={(value, callback) => callback && callback({ settings: { email: { newsletter: value?.email }, notification: { newsletter: value?.notification }, sms: { newsletter: value?.sms } } })}
      handleSendVerifyCode={() => {}}
      verifyPhoneState={{ result: null }}
      // (from the render's value, as the real controller's: two toggles in one go both say the same)
      toggleIsEdit={() => setIsEdit(!isEdit)}
      isHiddenAddress={false}
      {...rest}
    />
  )
}
