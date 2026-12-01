import React from 'react'
import { ListCount, PhoneControls } from './ListLayout/controls'
import { Toolbar } from './ListLayout/styles'

/**
 * The controls over the cards of the grid and of the showcase, at every width: the order, the shortcuts and the types
 * (the list design's phone controls), and how many stores there are (`count` null: not yet known, none said). They stick
 * under the header while the list scrolls. The types are the page's, which ask the API (`types`, `selectedType`,
 * `onTypeChange`: see `PhoneControls`); `chipFilters` are the page's own filters as the last chips of the row. `state` is
 * `listModel.INITIAL_LIST_STATE`'s shape, `onChange(patch)` merges into it.
 */
export const ListingToolbar = ({ state, onChange, delivery, types, selectedType, onTypeChange, count, openCount, chipFilters }) => (
  <Toolbar>
    <PhoneControls state={state} onChange={onChange} delivery={delivery} types={types} selectedType={selectedType} onTypeChange={onTypeChange} chipFilters={chipFilters} />
    <ListCount count={count} openCount={openCount} />
  </Toolbar>
)
