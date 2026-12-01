import React, { useEffect, useState } from 'react'
import { useParams, useHistory } from 'react-router-dom'
import { HelmetTags } from '../../components/HelmetTags'

import { Cms as CmsController } from '~ui/src/components/Cms'

export const Cms = (props) => {
  const { pageSlug } = useParams()
  const history = useHistory()
  const [helmetMetaTags, setHelmetMetaTags] = useState(null)

  // the tab of the page before does not stay on the next one
  useEffect(() => setHelmetMetaTags(null), [pageSlug])

  const cmsProps = {
    ...props,
    pageSlug,
    /* the page's title when the API sent no name */
    pageTitle: helmetMetaTags?.title,
    /* the tab says the page's SEO title or, without one, its name; the description is its SEO description */
    onChangeMetaTag: (title, description, page) => {
      setHelmetMetaTags({ title: title || page?.name || undefined, description })
    },
    handleCmsRedirect: () => {
      history.push('/pages')
    }
  }

  return (
    <>
      <HelmetTags page='pages' helmetMetaTags={helmetMetaTags} />
      {/* one page at a time: another slug starts its own state (a missing page does not stay on the next one) */}
      <CmsController key={pageSlug} {...cmsProps} />
    </>
  )
}

export default Cms
