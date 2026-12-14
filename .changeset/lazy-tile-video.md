---
"@stackla/widget-utils": minor
---

perf(handlebars): defer tile video download until its lazy fallback image loads
- `{{playVideo}}` renders the native video source as `data-src` with `preload="none"`; it is promoted to `src` and `load()`ed when the fallback image fires `load` (or `error`), so off-screen tile videos no longer download at page load
- Remove the invalid `loading="lazy"` and `reload="metadata"` attributes from the tile `<video>`
- YouTube tile iframes now use `loading="lazy"`
- Deprecate `features.preloadImages`, `sdk.setPreloadImages()`, `ITilesService.preloadImages` and the `onTileBgImgRenderComplete` callback; render tile images with `<img loading="lazy">` instead of `data-background-image`
