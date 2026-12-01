import { image, video } from './landing-hero.fixture.js'

export const VIDEO_PAGE_PATH = '/page/video-fixture'
export const YOUTUBE_EMBED = 'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE'
export const VIMEO_EMBED = 'https://player.vimeo.com/video/76979871'

export const videoPage = {
  slug: 'video-fixture',
  name: 'Kitchen videos',
  sections: [
    { id: 'intro', type: 'html', order: 0, text: { html: '<div style="min-height:125vh"><p>Kitchen notes</p></div>' } },
    {
      id: 'youtube',
      type: 'video',
      order: 1,
      text: { title: 'Kitchen tour' },
      settings: { url: 'https://youtu.be/M7lc1UVf-VE?start=12', poster: image('youtube-poster') }
    },
    {
      id: 'vimeo',
      type: 'video',
      order: 2,
      text: { title: 'Meet the chef' },
      settings: { url: 'https://vimeo.com/76979871' }
    },
    {
      id: 'file',
      type: 'video',
      order: 3,
      text: { title: 'Making tortillas' },
      settings: { url: video, poster: image('file-poster') }
    },
    {
      id: 'invalid',
      type: 'video',
      order: 4,
      settings: { url: 'https://youtube.com.invalid/watch?v=M7lc1UVf-VE' }
    }
  ]
}
