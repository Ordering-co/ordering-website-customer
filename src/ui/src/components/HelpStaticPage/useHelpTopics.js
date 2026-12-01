import { useCallback, useEffect, useRef, useState } from 'react'
import { useApi } from '~components/contexts/ApiContext'
import { cleanCmsHtml } from '~ui/src/components/Cms/cmsHtml'

export const LOADING = 'loading'
export const READY = 'ready'
export const FAILED = 'error'
export const EMPTY = 'empty'

/**
 * The pages of the help topics, from the site's CMS (`ordering.pages(slug)`). `topics[id]` is `{ phase, html, updated }`
 * and is missing until the topic is asked for: `loading`, `ready` (`html` is the page cleaned of the owner's styles and
 * of anything unsafe), `empty` (the CMS has no such page, or it has no text) or `error` (the request failed: `retry`).
 */
export const useHelpTopics = () => {
  const [ordering] = useApi()
  const [topics, setTopics] = useState({})
  const asked = useRef({})
  const sources = useRef({})
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    const open = sources.current
    return () => {
      alive.current = false
      Object.values(open).forEach((source) => source?.cancel?.())
    }
  }, [])

  const load = useCallback(async (topic) => {
    const set = (next) => alive.current && setTopics((all) => ({ ...all, [topic.id]: next }))
    set({ phase: LOADING })
    try {
      const source = {}
      sources.current[topic.id] = source
      const response = await ordering.pages(topic.slug).get({ cancelToken: source })
      const { error, result } = response.content
      // a page the CMS does not have is a topic without text, not a failure to load
      if (error) return set({ phase: response.status === 404 ? EMPTY : FAILED })
      const html = cleanCmsHtml(result?.body)
      set(html ? { phase: READY, html, updated: result.updated_at ?? null } : { phase: EMPTY })
    } catch (err) {
      if (err?.constructor?.name !== 'Cancel') set({ phase: FAILED })
    }
  }, [ordering])

  /** Asks for a topic once (a topic already asked for is left alone). */
  const request = useCallback((topic) => {
    if (asked.current[topic.id]) return
    asked.current[topic.id] = true
    load(topic)
  }, [load])

  /** Asks again for a topic that failed. */
  const retry = useCallback((topic) => load(topic), [load])

  return { topics, request, retry }
}
