const YOUTUBE = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com'])
const NO_COOKIE = new Set(['youtube-nocookie.com', 'www.youtube-nocookie.com'])
const VIMEO = new Set(['vimeo.com', 'www.vimeo.com'])
const YOUTUBE_ID = /^[a-zA-Z0-9_-]{11}$/
const VIDEO_FILE = /\.(?:mp4|webm)$/i

const httpUrl = (value) => {
  if (typeof value !== 'string' || !/^https?:\/\/[^\s\\]+$/i.test(value.trim())) return null
  try {
    const url = new URL(value.trim())
    return url.username || url.password ? null : url
  } catch (_) {
    return null
  }
}

export const sectionVideoPoster = (value) => httpUrl(value)?.href

/** Accept only known provider paths and rebuild embeds without the saved parameters. */
export const sectionVideoSource = (value) => {
  const url = httpUrl(value)
  if (!url) return null
  const { hostname, pathname } = url
  const short = hostname === 'youtu.be'
  const noCookie = NO_COOKIE.has(hostname)
  const youtube = YOUTUBE.has(hostname)
  const vimeo = VIMEO.has(hostname)
  const vimeoPlayer = hostname === 'player.vimeo.com'

  if (short || noCookie || youtube) {
    if (url.port) return null
    const id = short
      ? /^\/([^/]+)\/?$/.exec(pathname)?.[1]
      : youtube && pathname === '/watch'
        ? url.searchParams.get('v')
        : /^\/embed\/([^/]+)\/?$/.exec(pathname)?.[1]
    return id && YOUTUBE_ID.test(id) ? { kind: 'embed', src: `https://www.youtube-nocookie.com/embed/${id}` } : null
  }

  if (vimeo || vimeoPlayer) {
    if (url.port) return null
    const pattern = vimeoPlayer ? /^\/video\/([1-9]\d*)\/?$/ : /^\/([1-9]\d*)\/?$/
    const id = pattern.exec(pathname)?.[1]
    return id ? { kind: 'embed', src: `https://player.vimeo.com/video/${id}` } : null
  }

  return url.protocol === 'https:' && VIDEO_FILE.test(pathname) ? { kind: 'file', src: url.href } : null
}
