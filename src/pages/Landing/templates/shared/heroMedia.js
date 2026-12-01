import { themeImage, themeValue } from '~/utils/themeTokens'

const SLIDE_KEYS = Array.from({ length: 6 }, (_, index) => `landing_hero_slide_${index + 1}`)

const videoUrl = (value) => {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? value : null
  } catch (_) {
    return null
  }
}

/** The first usable frame is shared by the Worker and the initial client render. */
export const landingHeroMedia = (theme, header) => {
  const style = themeValue(theme, 'landing', 'base.hero_style')
  if (style === 'carousel') {
    const slides = [...new Set(SLIDE_KEYS.map((key) => themeImage(theme, key)).filter(Boolean))]
    if (slides.length) return { style, photo: slides[0], slides }
  }
  if (style === 'video') {
    const video = videoUrl(themeValue(theme, 'landing', 'base.hero_video_url'))
    if (video) return { style, photo: themeImage(theme, 'landing_hero_video_poster') || header, video }
  }
  return { style: 'image', photo: header }
}
