import React, { useId, useState } from 'react'

import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { LabeledField } from '~ui/src/styles/Field'
import { CodesDisclosure, RequestForm } from './partsStyles'

/**
 * "I have the codes from the email": the code and random fields of the page opened without (or with half of) its link,
 * folded, because almost nobody needs them. `renderSubmit` draws the submit of the design.
 */
export const ManualCodes = ({ form, code, random, renderSubmit }) => {
  const [, t] = useLanguage()
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const { register, errorProps, errorText, editField, fieldsId } = form
  return (
    <CodesDisclosure>
      <Button
        type='button'
        appearance='ghost'
        color='neutral'
        size='sm'
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((current) => !current)}
      >
        {t('RESET_PASSWORD_HAVE_CODES', 'I have the codes from the email')}
        <Icon name={open ? 'chevronUp' : 'chevronDown'} aria-hidden='true' />
      </Button>
      {open && (
        <RequestForm id={panelId} noValidate onSubmit={form.submit}>
          {!code && (
            <div>
              <LabeledField label={t('CODE', 'Code')} htmlFor={`${fieldsId}-code`}>
                <Input
                  id={`${fieldsId}-code`}
                  name='code'
                  aria-label={t('CODE', 'Code')}
                  ref={register({
                    required: t('RESET_PASSWORD_CODE_REQUIRED', 'The field code is required')
                  })}
                  placeholder={t('CODE', 'Code')}
                  onChange={editField}
                  autoComplete='off'
                  {...errorProps('code')}
                />
              </LabeledField>
              {errorText('code')}
            </div>
          )}
          {!random && (
            <div>
              <LabeledField label={t('RAMDON', 'Random')} htmlFor={`${fieldsId}-random`}>
                <Input
                  id={`${fieldsId}-random`}
                  name='random'
                  aria-label={t('RAMDON', 'Random')}
                  ref={register({
                    required: t('RESET_PASSWORD_RANDOM_REQUIRED', 'The field random is required')
                  })}
                  placeholder={t('RAMDON', 'Random')}
                  onChange={editField}
                  autoComplete='off'
                  {...errorProps('random')}
                />
              </LabeledField>
              {errorText('random')}
            </div>
          )}
          {renderSubmit()}
        </RequestForm>
      )}
    </CodesDisclosure>
  )
}
