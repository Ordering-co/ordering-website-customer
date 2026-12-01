import React from 'react'
import { useHistory } from 'react-router-dom'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { goTo, jumpTo } from '~/pages/Landing/chrome/navigate'
import { faqPageJsonLd } from './faqData'
import { textLinks } from './textLinks'
import { Answer, AnswerLinks, AnswerText, Item, List, Marker, Question, QuestionText, TextLink } from './styles'

const linkProps = (href, history) => {
  if (href.startsWith('#')) return { href, onClick: jumpTo(href.slice(1)) }
  if (href.startsWith('/') && !href.startsWith('//')) return { href, onClick: goTo(history, href) }
  return /^https?:/i.test(href) ? { href, target: '_blank', rel: 'noopener noreferrer' } : { href }
}

// the JSON sits in a script element: no text in it may close the tag
const scriptJson = (data) => JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')

/**
 * Questions and answers in native `<details>` elements, usable without JavaScript. The caller draws
 * the section and its title around the list.
 * @param {object} props
 * @param {{ question: string, answer: string, links?: { label: string, href: string }[] }[]} props.items `answer` is
 *   plain text (its line breaks stay); `links` go under it: an app path, `#section-id`, or a full or `tel:` URL
 * @param {boolean} [props.structuredData] Set to false when the page emits its own aggregate FAQPage.
 * @param {'plain'|'editorial'} [props.variant] `editorial` sets the questions in the heading font
 */
export const FaqList = ({ items, variant = 'plain', structuredData = true }) => {
  const history = useHistory()
  if (!items?.length) return null
  return (
    <>
      <List data-faq-list=''>
        {items.map((item, index) => (
          <Item key={`${index}-${item.question}`}>
            <Question>
              <QuestionText $variant={variant}>{item.question}</QuestionText>
              <Marker><Icon name='chevronDown' size='md' /></Marker>
            </Question>
            <Answer>
              <AnswerText>
                {textLinks(item.answer).map((part, at) => (typeof part === 'string' ? part : <TextLink key={at} {...linkProps(part.href, history)}>{part.href}</TextLink>))}
              </AnswerText>
              {item.links?.length > 0 && (
                <AnswerLinks>
                  {item.links.map((link) => (
                    <Button key={link.href + link.label} appearance='plain' nativeButton={false} role='link' render={<a {...linkProps(link.href, history)} />}>
                      {link.label}
                    </Button>
                  ))}
                </AnswerLinks>
              )}
            </Answer>
          </Item>
        ))}
      </List>
      {structuredData && <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: scriptJson(faqPageJsonLd(items)) }} />}
    </>
  )
}
