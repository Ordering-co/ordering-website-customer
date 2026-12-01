import React from 'react'
import styled from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { SectionInner, SectionRoot } from '~/pages/Landing/sections/shared/styles'
import { themeSpace } from '~/utils/themeTokens'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~ui/src/design-system/components/Tabs'
import { RichTextContent } from './RichText'
import { sectionText } from './text'

const Panel = styled.div`
  padding-block-start: ${({ theme }) => themeSpace(theme, 'lg')};
`

export const LegalTabs = ({ sections, title }) => {
  const [, t] = useLanguage()
  return (
    <SectionRoot data-page-section='legal'>
      <SectionInner>
        <Tabs defaultValue='restaurant'>
          <TabsList aria-label={title}>
            {sections.map(section => (
              <TabsTrigger key={section.id} value={section.id}>
                {sectionText(section).title || (section.id === 'restaurant'
                  ? t('SITE_LEGAL_RESTAURANT', 'Restaurant')
                  : t('SITE_LEGAL_PLATFORM', 'Platform'))}
              </TabsTrigger>
            ))}
          </TabsList>
          {sections.map(section => (
            <TabsContent key={section.id} value={section.id}>
              <Panel>
                <RichTextContent section={section} linkUrls />
              </Panel>
            </TabsContent>
          ))}
        </Tabs>
      </SectionInner>
    </SectionRoot>
  )
}
