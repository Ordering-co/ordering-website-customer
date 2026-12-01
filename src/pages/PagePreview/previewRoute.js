// The address of the draft preview the Dashboard's Builder shows in a frame. Apart from the page so the app's entry chunk (App) takes only this.
export const PAGE_PREVIEW_PATH = '/__preview/page'

/** Whether `pathname` is the preview's, with or without a trailing slash. */
export const isPagePreviewPath = (pathname) => String(pathname ?? '').replace(/\/+$/, '') === PAGE_PREVIEW_PATH
