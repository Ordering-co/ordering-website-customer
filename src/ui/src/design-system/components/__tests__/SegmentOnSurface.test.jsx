import React from 'react'
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { ThemeProvider } from 'styled-components'
import { buildAppTheme } from '~/utils/appTheme'
import { Radio, RadioGroup } from '../Radio'
import { Tabs, TabsList, TabsTrigger } from '../Tabs'

const theme = buildAppTheme(null, null)

// a segment that is not chosen is read on the surface it is on (a footer says its muted color with --surface-muted), the theme's
// own inactive color where no surface says it: the same text_muted on a black band was 3.4:1
describe('segmented controls on a surface that is not the page', () => {
  it('the radio segment takes its inactive color from --surface-muted, falling back to the tabs\' own', () => {
    const view = render(
      <ThemeProvider theme={theme}>
        <RadioGroup segmented variant='pill' size='sm' aria-label='Appearance' value='a' onValueChange={() => {}}>
          <Radio appearance='segment' value='a' label='A' />
          <Radio appearance='segment' value='b' label='B' />
        </RadioGroup>
      </ThemeProvider>
    )
    const inactive = view.getByRole('radio', { name: 'B' })
    expect(inactive.className).toContain('var(--surface-muted,var(--ui-tabs-inactive))')
  })

  it('the tabs trigger does the same', () => {
    const view = render(
      <ThemeProvider theme={theme}>
        <Tabs defaultValue='a'>
          <TabsList aria-label='x'>
            <TabsTrigger value='a'>A</TabsTrigger>
            <TabsTrigger value='b'>B</TabsTrigger>
          </TabsList>
        </Tabs>
      </ThemeProvider>
    )
    expect(view.getByRole('tab', { name: 'B' }).className).toContain('var(--surface-muted,var(--ui-tabs-inactive))')
  })
})
