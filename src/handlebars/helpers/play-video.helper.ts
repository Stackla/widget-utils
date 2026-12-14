import Handlebars from "handlebars"
import { getIcons } from "./load-icons.helper"
import { Tile } from "../../types"

function getImageTag(tile: Tile, widgetId: string, extraAttributes = "") {
  const { id, image } = tile

  return `
  ${getIcons(tile, widgetId)}
  <img class='fallback-image' tile-id="${id}" src="${image}" loading="lazy" width="120"${extraAttributes}/>
  `
}

/**
 * Inline handler for the lazy fallback image of a native video tile.
 *
 * `<video>` has no native lazy loading, so the video source is rendered as `data-src` and only
 * promoted to `src` once the browser has fetched the lazy fallback image (i.e. the tile is near the
 * viewport). It also runs on `error`, so a broken thumbnail does not stop the video from playing.
 * The fallback image is always the element directly before the `<video>`.
 */
function getLoadVideoFunctionString() {
  return `var video=this.nextElementSibling;
  if(!video||video.tagName!=='VIDEO')return;
  var source=video.querySelector('source[data-src]');
  if(!source)return;
  source.src=source.getAttribute('data-src');
  source.removeAttribute('data-src');
  video.load();
  `
}

function getManipulateFunctionString() {
  return `this.removeAttribute('controls'); 
  this.muted=true; 
  this.parentElement.querySelector('.fallback-image').style.display='none'; 
  this.style.display='flex';
  this.parentElement.parentElement.parentElement.querySelectorAll('.icon-play').forEach((el) => {
    el.style.display='none';
  });
  `
}

export function createVideoTag(tile: Tile, widgetId: string) {
  const videoUrl = tile?.video?.standard_resolution.url ?? ""
  const escapedVideoUrl = Handlebars.escapeExpression(videoUrl)
  const imageTag = getImageTag(tile, widgetId, ` onload="${getLoadVideoFunctionString()}" onerror="this.onload()"`)

  return `${imageTag}<video style="display:none;" preload="none" class="video-content"
  oncanplaythrough="${getManipulateFunctionString()}" 
  controls autoplay muted loop>
  <source data-src="${escapedVideoUrl + "#t=0.1"}" type="video/mp4">
  </video>`
}

export function loadPlayVideoHelper(hbs: typeof Handlebars, widgetId: string) {
  hbs.registerHelper("playVideo", function (tile) {
    let videoTag = ""
    const source = tile.source
    const imageTag = getImageTag(tile, widgetId)

    switch (source) {
      case "tiktok": {
        const tiktokId = tile.original_url.split("/")[5].split("?")[0]
        const videoLink = `https://www.tiktok.com/player/v1/${tiktokId}?autoplay=1&loop=1&controls=0`
        videoTag =
          `${imageTag}<iframe` +
          ` loading="lazy" onload="${getManipulateFunctionString()}" class="video-content" allowfullscreen src="${videoLink}"></iframe>`
        break
      }
      case "youtube": {
        const youtubeEmbedUrl = tile.embed_url ?? ""
        const youtubeVideoLink = `//www.youtube.com/embed/${youtubeEmbedUrl}?autoplay=1&mute=1&playlist=${youtubeEmbedUrl}&loop=1&controls=0`
        videoTag =
          `${imageTag}<iframe` +
          ` loading="lazy" onload="${getManipulateFunctionString()}" class="video-content" allowfullscreen src="${youtubeVideoLink}"></iframe>`
        break
      }
      default: {
        videoTag = createVideoTag(tile, widgetId)
      }
    }

    return new hbs.SafeString(videoTag)
  })
}
