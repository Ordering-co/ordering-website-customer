const plainText = (value) => typeof value === 'string' ? value.trim() : ''

/** Public FAQ section items, shared by the custom page and the Worker's structured data. */
export const faqSectionItems = (section) => {
  const items = section?.text?.items
  return (Array.isArray(items) ? items : [])
    .map((item) => ({ question: plainText(item?.question), answer: plainText(item?.answer) }))
    .filter(({ question, answer }) => question && answer)
}

/** The schema.org `FAQPage` of these questions: what the page shows, and no more. */
export const faqPageJsonLd = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: items.map(({ question, answer }) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } }))
})
