import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { LanguageSelector } from '../index'
import { LanguageSelectorList } from '../../LanguageSelectorList'
import { useEnabledLanguages } from '../../../hooks/useEnabledLanguages'

// the enabled languages are asked for once per load. The header's selector moves from the narrow place
// to the wide one on the first render (the width is unknown), and the menu reads the same list: the controller's own
// request used to be cancelled and asked again, and the menu asked a third time.
const api = vi.hoisted(() => ({ get: undefined, ordering: undefined }))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [api.ordering] }))

const languageTuple = vi.hoisted(() => [{ language: { code: 'en' } }, (key, fallback) => fallback ?? key, () => {}])
vi.mock('~components/contexts/LanguageContext', () => ({ useLanguage: () => languageTuple }))

const MenuProbe = () => {
  const { hasMultiple } = useEnabledLanguages()
  return <span data-testid='menu'>{String(hasMultiple)}</span>
}

const Page = ({ wide }) => (
  <>
    {wide ? <section><LanguageSelector /></section> : <div><LanguageSelector /></div>}
    <MenuProbe />
    <LanguageSelectorList />
  </>
)

describe('enabled languages', () => {
  it('are requested once, however many selectors mount or move', async () => {
    api.get = vi.fn().mockResolvedValue({ content: { error: false, result: [{ id: 1, code: 'en', name: 'English', default: true }, { id: 2, code: 'es', name: 'Spanish' }] } })
    api.ordering = { languages: () => ({ where: () => ({ get: api.get }) }) }

    const view = renderWithProviders(<Page wide={false} />)
    view.rerender(<Page wide />)
    await waitFor(() => expect(view.getByTestId('menu')).toHaveTextContent('true'))
    expect(view.getByRole('combobox', { name: 'Language' })).toBeInTheDocument()

    expect(api.get).toHaveBeenCalledTimes(1)
    // and never with a cancel token: nothing is left to be cancelled when the selector moves
    expect(api.get.mock.calls.every(([options]) => !options?.cancelToken)).toBe(true)
  })
})
