import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { landingHeroMedia } from './heroMedia'

const HEADER = 'https://img.test/header.webp'
const FIRST = 'https://img.test/first.webp'
const LAST = 'https://img.test/last.webp'
const VIDEO = 'https://media.test/hero.mp4'

const theme = (base, images) => buildAppTheme(null, { version: 2, values: { components: { landing: { base } }, images } })

describe('Full Website hero theme', () => {
  it('completes an old theme as image and uses the store header', () => {
    expect(landingHeroMedia(theme(), HEADER)).toEqual({ style: 'image', photo: HEADER })
  })

  it('reads API image slots in order, omitting gaps and duplicates', () => {
    const configured = theme({ hero_style: 'carousel' }, {
      landing_hero_slide_2: FIRST,
      landing_hero_slide_3: FIRST,
      landing_hero_slide_6: LAST
    })
    expect(landingHeroMedia(configured, HEADER)).toEqual({ style: 'carousel', photo: FIRST, slides: [FIRST, LAST] })
    expect(landingHeroMedia(theme({ hero_style: 'carousel' }), HEADER)).toEqual({ style: 'image', photo: HEADER })
  })

  it('uses a video poster before the store header and rejects a non-HTTP source', () => {
    const configured = theme({ hero_style: 'video', hero_video_url: VIDEO }, { landing_hero_video_poster: FIRST })
    expect(landingHeroMedia(configured, HEADER)).toEqual({ style: 'video', photo: FIRST, video: VIDEO })
    expect(landingHeroMedia(theme({ hero_style: 'video', hero_video_url: VIDEO }), HEADER)).toEqual({
      style: 'video', photo: HEADER, video: VIDEO
    })
    expect(landingHeroMedia(theme({ hero_style: 'video', hero_video_url: 'javascript:alert()' }), HEADER)).toEqual({
      style: 'image', photo: HEADER
    })
  })
})
