import { describe, expect, it } from 'vitest'
import { sectionVideoSource } from '../videoSource.js'

const youtube = 'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE'
const vimeo = 'https://player.vimeo.com/video/76979871'

describe('custom page video URL', () => {
  it.each([
    'https://www.youtube.com/watch?v=M7lc1UVf-VE&feature=share',
    'https://youtu.be/M7lc1UVf-VE?t=13',
    'https://youtube.com/embed/M7lc1UVf-VE',
    'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE'
  ])('normalizes %s to the privacy-enhanced embed host', (url) => {
    expect(sectionVideoSource(url)).toEqual({ kind: 'embed', src: youtube })
  })

  it.each(['https://vimeo.com/76979871?share=copy', 'https://player.vimeo.com/video/76979871'])(
    'normalizes %s to the Vimeo player',
    (url) => expect(sectionVideoSource(url)).toEqual({ kind: 'embed', src: vimeo })
  )

  it.each([
    'https://media.example/clip.mp4?signature=example',
    'https://media.example/clip.WEBM'
  ])('keeps the HTTPS file URL %s', (url) => {
    expect(sectionVideoSource(url)).toEqual({ kind: 'file', src: url })
  })

  it.each([
    'https://youtube.com.example/watch?v=M7lc1UVf-VE',
    'https://youtube.com@untrusted.example/watch?v=M7lc1UVf-VE',
    'https://untrusted.example@www.youtube.com/watch?v=M7lc1UVf-VE',
    'https://www.youtube.com:8443/watch?v=M7lc1UVf-VE',
    'https://www.youtube.com/watch?v=too-short',
    'https://youtu.be/M7lc1UVf-VE/other',
    'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE%2fother',
    'https://player.vimeo.com/video/not-an-id',
    'https://vimeo.com/76979871/other',
    'http://media.example/clip.mp4',
    'https://media.example/clip.html?file=clip.webm',
    'javascript:alert(1)',
    '//youtu.be/M7lc1UVf-VE',
    null
  ])('rejects %s', (url) => {
    expect(sectionVideoSource(url)).toBeNull()
  })
})
