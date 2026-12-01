import React from 'react'
import { LiveBand, itemsOf, textOf } from './shared'
import { Milestones, Steps } from './styles'

/** `timeline`: the milestones of `text.items` (`{ year, title, body }`) in the order given; one is enough, none hides it. */
export const Timeline = ({ section }) => {
  const items = itemsOf(section, ['year', 'title', 'body']).filter((item) => item.title)
  if (!items.length) return null
  return (
    <LiveBand section={section} title={textOf(section, 'title')}>
      <Milestones>
        {items.map((item, index) => (
          <li key={index}>
            {item.year && <b>{item.year}</b>}
            <div><h3>{item.title}</h3>{item.body && <p>{item.body}</p>}</div>
          </li>
        ))}
      </Milestones>
    </LiveBand>
  )
}

/** `steps`: the steps of `text.items` (`{ title, body }`), numbered by their place; none hides the section. */
export const StepsSection = ({ section }) => {
  const items = itemsOf(section, ['title', 'body']).filter((item) => item.title)
  if (!items.length) return null
  return (
    <LiveBand section={section} title={textOf(section, 'title')}>
      <Steps $count={items.length}>
        {items.map((item, index) => (
          <li key={index}><b aria-hidden='true'>{index + 1}</b><h3>{item.title}</h3>{item.body && <p>{item.body}</p>}</li>
        ))}
      </Steps>
    </LiveBand>
  )
}
