export const buildPwaPluginOptions = () => ({
  disable: false,
  registerType: 'autoUpdate',
  injectRegister: null,
  manifest: false,
  workbox: {
    globPatterns: ['**/*.{js,css,svg,png,jpg,jpeg,webp,woff,woff2,ico}'],
    // Optional media and controls load on the pages that use them.
    globIgnores: [
      '**/index.html', '**/*.html', '**/manifest.json', '**/address-map-illustration-*.svg',
      '**/cmsHtml-*.js', '**/smoothscroll-*.js',
      '**/product-*.jpg', '**/{left-arrow,right-arrow,map-pin,not-found-lighting,search-icon,wallet-points}-*.svg',
      '**/HeroCarousel-*.js', '**/HeroVideo-*.js', '**/useHeroPlayback-*.js'
    ],
    navigateFallback: null,
    navigateFallbackDenylist: [/.*/],
    maximumFileSizeToCacheInBytes: 15 * 1024 * 1024
  },
  // A Vite-dev SW intercepts the HMR websocket. Register only after `pnpm build`.
  devOptions: { enabled: false }
})
