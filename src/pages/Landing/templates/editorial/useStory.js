import { usePageSections } from '~ui/hooks/usePageSections'
import { useBrand } from '../../sections/FranchiseHome'

/**
 * The brand's story: the site's `brand.story`, else the main store's `about`, else its short line (`description`, which a
 * store that tells its story there has in the hero too). When the line is the story, `inStory` is true and the hero leaves
 * it out (the hero is the headline and the button), unless the theme hides the story's section: then the line stays in the hero.
 */
export const useStory = () => {
  const { isVisible } = usePageSections('landing')
  const brand = useBrand()
  const inStory = !brand.story && !!brand.tagline && isVisible('about')
  return { text: brand.story || (inStory ? brand.tagline : ''), inStory, loading: brand.loading }
}
