import React, { useEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { themeColor } from '~/utils/themeColors'
import { themeSpace, themeText } from '~/utils/themeTokens'

const MoreWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding-block: ${({ theme }) => themeSpace(theme, 'xl')};
  text-align: center;
`

const MoreStatus = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body')}
  &:focus {
    outline: none;
  }
`

const withValues = (text, values) => Object.entries(values).reduce((out, [key, value]) => out.replace(`_${key}_`, value), text)

/**
 * The "Show more" of the store list, for the three designs of the customer's page (the call center keeps the
 * infinite scroll). It asks the controller for the next page; while it loads, the button is busy and a status
 * says so; when the last page arrives, the button goes and the status takes the focus it had.
 */
export const LoadMore = ({ shown, total, hasMore, loading, onLoadMore }) => {
  const [, t] = useLanguage()
  const status = useRef(null)
  // Once pressed, the status stays after the last page: "Showing 43 of 43" says there is no more
  const [used, setUsed] = useState(false)

  // The button that was pressed leaves with the last page: its status takes the focus it had
  useEffect(() => {
    // (only when the focus fell to the page: someone who moved on elsewhere keeps theirs)
    if (!hasMore && !loading && used && document.activeElement === document.body) status.current?.focus()
  }, [hasMore, loading, used])

  if (!hasMore && !loading && !used) return null
  const text = loading
    ? t('LISTING_LOADING_MORE', 'Loading more stores…')
    : total > 0 && shown > 0
      ? withValues(t('LISTING_SHOWN_OF', 'Showing _shown_ of _total_'), { shown, total })
      : ''
  return (
    <MoreWrapper data-doc-control='business-list-load-more'>
      <MoreStatus ref={status} tabIndex={-1} role='status' aria-live='polite'>{text}</MoreStatus>
      {hasMore && (
        <Button
          appearance='outline'
          color='neutral'
          loading={loading}
          onClick={() => {
            setUsed(true)
            onLoadMore()
          }}
        >
          {t('LISTING_SHOW_MORE', 'Show more stores')}
        </Button>
      )}
    </MoreWrapper>
  )
}
