import React, { useEffect, useId, useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { homeMenu } from '../../landingReads'
import { useStoreLanding } from '../../useStoreLanding'
import { LandingSection, LandingSkeleton } from '../../sections/shared/LandingSection'
import { OrderLink } from '../../sections/shared/OrderLink'
import { DishCard } from '../shared/DishCard'
import { nativeLang, splitNative } from '../magazine/facts'
import { dishesPerCategory } from './settings'
import { sentenceCase } from './text'
import { CartaLayout, CartaPanel, CategoryIndex, Dishes, PanelHead, PanelNative, PanelTitle, TabCount, TabFace, TabName, TabNative } from './styles'

const fill = (text, values) => Object.entries(values).reduce((out, [key, value]) => out.replace(`_${key}_`, () => value), text)

// the key that moves the selection, by the index of the tab it lands on (arrows both ways: the index is a column on a
// wide screen and a row on a phone)
const targetOf = (key, index, last) => {
  if (key === 'ArrowDown' || key === 'ArrowRight') return index === last ? 0 : index + 1
  if (key === 'ArrowUp' || key === 'ArrowLeft') return index === 0 ? last : index - 1
  if (key === 'Home') return 0
  if (key === 'End') return last
  return -1
}

/**
 * The menu as the home page's spine ("featured" in the design "The menu first"): the food categories as an index, the
 * main ones first, and beside it the picked category's first dishes (`components.landing.base.menu_dishes_per_category`)
 * as rows with their photo and a "+" that opens the menu, then "See all N in <category>" when there are more. It is
 * there whether or not the store flagged featured dishes. The index is the approved mockup's: a column beside the panel
 * from a wide screen, sticky under the header, each category with its name, the name in the other script under it and
 * its number of dishes; on a phone a row of chips stuck under the header, scrolling sideways. It is WAI-ARIA tabs
 * with automatic activation (the arrows, Home and End move the focus and select, Tab goes into the panel). Nothing to
 * show, or the read failed: no section. `showPrice` false is the brand home's showcase: the dishes without their price
 * (the prices are each store's).
 */
export const MenuCarta = ({ store, showPrice = true }) => {
  const theme = useTheme()
  const [language, t] = useLanguage()
  const { menu } = useStoreLanding(store, ['menu'])
  const [picked, setPicked] = useState(null)
  const id = useId()
  const tabs = useRef([])
  const bar = useRef(null)
  const panel = useRef(null)
  const touched = useRef(false)

  const categories = menu.data?.length ? homeMenu(menu.data, dishesPerCategory(theme)) : []
  const current = categories.find((category) => String(category.id) === picked) || categories[0]

  // after the visitor picks a category: the chip comes into view in its row, and the panel starts under the stuck bar
  useEffect(() => {
    if (!touched.current || !current) return
    const tab = tabs.current[categories.indexOf(current)]
    tab?.scrollIntoView?.({ inline: 'center', block: 'nearest' })
    const edge = bar.current && getComputedStyle(bar.current).flexDirection === 'row' ? bar.current.getBoundingClientRect().bottom : 0
    const top = panel.current?.getBoundingClientRect().top ?? 0
    if (top < edge) window.scrollBy(0, top - edge)
  }, [current?.id])

  if (menu.loading) return <LandingSkeleton name='featured' items={4} ratio='3 / 1' min='40ch' />
  if (!categories.length) return null

  const total = menu.data.reduce((sum, category) => sum + category.count, 0)
  const label = t('LANDING_MENU_CATEGORIES', 'Menu categories')
  const selectAt = (index, focus) => {
    touched.current = true
    setPicked(String(categories[index].id))
    if (focus) tabs.current[index]?.focus()
  }
  const onKeyDown = (event) => {
    const index = categories.indexOf(current)
    const to = targetOf(event.key, index, categories.length - 1)
    if (to < 0) return
    event.preventDefault()
    selectAt(to, true)
  }
  const parts = (category) => {
    const { latin, native } = splitNative(category.name)
    return { name: sentenceCase(latin), native, lang: nativeLang(native, language?.code) || undefined }
  }
  const head = parts(current)

  return (
    <LandingSection
      name='featured'
      title={t('MENU', 'Menu')}
      description={fill(t('LANDING_MENU_SUMMARY', '_items_ items in _categories_ categories'), { items: total, categories: categories.length })}
      action={<OrderLink appearance='outline'>{fill(t('LANDING_MENU_SEE_ALL_ITEMS', 'See all _count_ items'), { count: total })}</OrderLink>}
    >
      <CartaLayout>
        <CategoryIndex ref={bar} role='tablist' aria-label={label} onKeyDown={onKeyDown}>
          {categories.map((category, index) => {
            const { name, native, lang } = parts(category)
            const selected = category === current
            return (
              <Button
                key={category.id}
                ref={(node) => { tabs.current[index] = node }}
                appearance='plain'
                type='button'
                role='tab'
                id={`${id}-tab-${category.id}`}
                aria-selected={selected}
                aria-controls={selected ? `${id}-panel` : undefined}
                tabIndex={selected ? 0 : -1}
                onClick={() => selectAt(index, false)}
              >
                <TabFace>
                  <TabName>{name}</TabName>
                  {native && <TabNative lang={lang}>{native}</TabNative>}
                  <TabCount>{category.count}</TabCount>
                </TabFace>
              </Button>
            )
          })}
        </CategoryIndex>
        <CartaPanel ref={panel} role='tabpanel' id={`${id}-panel`} aria-labelledby={`${id}-tab-${current.id}`}>
          <PanelHead>
            <PanelTitle>
              {head.name}
              {head.native && <PanelNative lang={head.lang}>{head.native}</PanelNative>}
            </PanelTitle>
            {current.count > current.dishes.length && (
              <OrderLink appearance='link'>{fill(t('LANDING_MENU_SEE_ALL_IN', 'See all _count_ in _category_'), { count: current.count, category: [head.name, head.native].filter(Boolean).join(' ') })}</OrderLink>
            )}
          </PanelHead>
          <Dishes>
            {current.dishes.map((dish) => <li key={dish.id}><DishCard dish={dish} variant='row' showPrice={showPrice} /></li>)}
          </Dishes>
        </CartaPanel>
      </CartaLayout>
    </LandingSection>
  )
}
