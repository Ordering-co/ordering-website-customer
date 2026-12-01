// `/app` is the site's own door to the app stores (the Worker answers it): a plain link, not a route of the SPA. Its own module, so a
// home that links to it (the daypart's App band) does not load the AppCta band and its styles for a string.
export const APP_PATH = '/app'
