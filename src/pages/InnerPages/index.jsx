import React from 'react'
import { PageOrFixed } from '../CustomPage/PageOrFixed'
import { CateringPage } from '../Catering'
import { ContactPage } from './Contact'
import { FranchisingPage } from './Franchising'
import { OurStoryPage } from './OurStory'
import { CATERING_PATH, CONTACT_PATH, FRANCHISING_PATH, STORY_PATH } from './routes'
import { pagesSlugOf } from './pagesRoutes'

// the page of each of `INNER_PATHS`: one chunk, loaded by App only on these addresses
const PAGES = { [CATERING_PATH]: CateringPage, [CONTACT_PATH]: ContactPage, [STORY_PATH]: OurStoryPage, [FRANCHISING_PATH]: FranchisingPage }

export const InnerPage = ({ path }) => {
  const Page = PAGES[path]
  return Page ? <Page /> : null
}

// what App mounts: the site's Pages page of the same slug when it has one, else the fixed page (PageOrFixed)
export const InnerPageOrPages = ({ path }) => (
  <PageOrFixed slug={pagesSlugOf(path)}><InnerPage path={path} /></PageOrFixed>
)

export default InnerPageOrPages
