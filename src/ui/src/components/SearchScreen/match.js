import { normalize } from '~ui/src/components/BusinessListingSearch/searchModel'

/** Whether `text` holds `term`, without caring for case or accents: the filter the searches of the site use. Its own
 *  module so a page can filter without loading the search screen (it is lazy). */
export const matchesTerm = (text, term) => normalize(text).includes(normalize(term))

export { normalize as normalizeText }
