import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useStoreLanding } from '../Landing/useStoreLanding'
import { menuTotal } from '../Landing/templates/editorial/text'
import { LiveBand, LiveState, useLiveStatus, useLiveStores, useMainStoreObject } from './shared'
import { Numbers } from './styles'

const ALL = ['stores', 'items', 'founded']

// A positive whole number, or null: a figure the project has no value for is left out
const count = (value) => (Number.isInteger(value) && value > 0 ? value : null)

const metricsOf = (section) => {
  const list = Array.isArray(section.settings?.metrics) ? section.settings.metrics.filter((metric) => ALL.includes(metric)) : []
  return list.length ? [...new Set(list)] : ALL
}

const founded = (section) => count(Number(section.settings?.founded_year))

const Figures = ({ section, values }) => {
  const [, t] = useLanguage()
  const labels = section.text?.labels && typeof section.text.labels === 'object' ? section.text.labels : {}
  // the labels the inner pages already say, unless the section's `text.labels` does
  const fallback = {
    stores: t('STORY_FIGURE_STORES', 'Stores today.'),
    items: t('STORY_FIGURE_MENU', 'Items on the menu.'),
    founded: t('STORY_FIGURE_YEAR', 'The year it started.')
  }
  const shown = metricsOf(section).map((metric) => ({ metric, value: values[metric] })).filter((item) => item.value)
  if (!shown.length) return null
  return (
    <LiveBand section={section}>
      <Numbers $count={shown.length} data-brand-numbers=''>
        {shown.map(({ metric, value }) => (
          <li key={metric}><b>{value}</b><span>{(typeof labels[metric] === 'string' && labels[metric].trim()) || fallback[metric]}</span></li>
        ))}
      </Numbers>
    </LiveBand>
  )
}

// the stores' count and the menu's items come from the home's cached reads
const WithReads = ({ section }) => {
  const stores = useLiveStores(null)
  const main = useMainStoreObject(stores)
  const landing = useStoreLanding(metricsOf(section).includes('items') ? (stores.single ?? main?.id ?? null) : null, ['menu'])
  const live = useLiveStatus([stores, landing.business, landing.menu], 'page_section_brand_numbers')
  if (live.status !== 'ready') return <LiveState section={section} {...live} />
  return <Figures section={section} values={{ stores: count(stores.list.length), items: count(menuTotal(landing.menu.data)), founded: founded(section) }} />
}

/**
 * `brand_numbers`: big figures of the brand: the number of stores, the items on the main store's menu and the year it was founded
 * (`settings.founded_year`), the ones `settings.metrics` lists and in its order (all three without it). The labels are
 * `text.labels`. A figure with no value is left out and with none the section paints nothing. Only `founded` reads nothing.
 */
export const BrandNumbers = ({ section }) => (
  metricsOf(section).some((metric) => metric !== 'founded')
    ? <WithReads section={section} />
    : <Figures section={section} values={{ founded: founded(section) }} />
)
