import Handlebars from "handlebars"
import { loadPlayVideoHelper } from "./play-video.helper"

describe("loadPlayVideoHelper", () => {
  beforeAll(() => {
    loadPlayVideoHelper(Handlebars, "unknown")
  })

  it("should generate a video tag with url, width and height", () => {
    const template = Handlebars.compile(`{{playVideo tile width height}}`)

    const result = template({
      tile: {
        source: "instagram",
        video: {
          standard_resolution: {
            url: "https://example.com/video.mp4"
          }
        }
      },
      width: "100%",
      height: "100%"
    })
    expect(result.trim()).toMatchSnapshot()
  })

  it("should escape the URL, width and height to prevent XSS", () => {
    const template = Handlebars.compile(`{{playVideo tile width}}`)

    const result = template({
      tile: {
        source: "instagram",
        video: {
          standard_resolution: {
            url: "https://example.com/<script>alert(1)</script>.mp4"
          }
        }
      },
      width: '100" onClick="alert(1)',
      height: '100" onClick="alert(1)'
    })

    expect(result.trim()).toMatchSnapshot()
  })

  it("should handle undefined width and height gracefully", () => {
    const template = Handlebars.compile(`{{playVideo tile}}`)

    const result = template({
      tile: {
        source: "instagram",
        video: {
          standard_resolution: {
            url: "https://example.com/video.mp4"
          }
        }
      }
    })
    expect(result.trim()).toMatchSnapshot()
  })

  it("should return an empty string if URL is null or undefined", () => {
    const template = Handlebars.compile(`{{playVideo tile}}`)

    const result = template({
      tile: {
        source: "instagram",
        video: {
          standard_resolution: {
            url: null
          }
        }
      }
    })
    expect(result.trim()).toMatchSnapshot()
  })

  it("should generate a video with embedly html", () => {
    const template = Handlebars.compile(`{{playVideo tile width height}}`)

    const result = template({
      tile: {
        source: "tiktok",
        original_url:
          "https://www.tiktok.com/@jacquefromtheblock/video/7226405581324651819?is_from_webapp=1&sender_device=pc&web_id=7204611010241037826"
      },
      width: "100%",
      height: "100%"
    })
    expect(result.trim()).toMatchSnapshot()
  })
  describe("native video lazy loading", () => {
    const videoUrl = "https://example.com/video.mp4"

    function renderVideoTile() {
      const template = Handlebars.compile(`{{playVideo tile}}`)
      const container = document.createElement("div")
      container.innerHTML = template({
        tile: {
          id: "tile-1",
          source: "instagram",
          image: "https://example.com/image.jpg",
          video: { standard_resolution: { url: videoUrl } }
        }
      })
      document.body.appendChild(container)

      const image = container.querySelector<HTMLImageElement>("img.fallback-image")
      const video = container.querySelector<HTMLVideoElement>("video.video-content")
      const source = video?.querySelector<HTMLSourceElement>("source")

      if (!image || !video || !source) {
        throw new Error("playVideo did not render the expected markup")
      }

      return { container, image, video, source }
    }

    let loadSpy: jest.SpyInstance

    beforeEach(() => {
      loadSpy = jest.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined)
    })

    afterEach(() => {
      loadSpy.mockRestore()
      document.body.innerHTML = ""
    })

    it("renders the video source as data-src with preload none and no src", () => {
      const { video, source } = renderVideoTile()

      expect(video.getAttribute("preload")).toBe("none")
      expect(video.hasAttribute("reload")).toBe(false)
      expect(video.hasAttribute("loading")).toBe(false)
      expect(video.hasAttribute("src")).toBe(false)
      expect(source.getAttribute("data-src")).toBe(`${videoUrl}#t=0.1`)
      expect(source.hasAttribute("src")).toBe(false)
      expect(video.hasAttribute("autoplay")).toBe(true)
      expect(video.getAttribute("oncanplaythrough")).toContain(".fallback-image')")
    })

    it("keeps the fallback image lazy and renders it before the video", () => {
      const { image, video } = renderVideoTile()

      expect(image.getAttribute("loading")).toBe("lazy")
      expect(image.nextElementSibling).toBe(video)
    })

    it("does not load the video until the fallback image has loaded", () => {
      const { image, video, source } = renderVideoTile()

      expect(loadSpy).not.toHaveBeenCalled()

      image.dispatchEvent(new Event("load"))

      expect(source.getAttribute("src")).toBe(`${videoUrl}#t=0.1`)
      expect(source.hasAttribute("data-src")).toBe(false)
      expect(loadSpy).toHaveBeenCalledTimes(1)
      expect(loadSpy.mock.contexts[0]).toBe(video)
    })

    it("loads the video when the fallback image fails to load", () => {
      const { image, source } = renderVideoTile()

      image.dispatchEvent(new Event("error"))

      expect(source.getAttribute("src")).toBe(`${videoUrl}#t=0.1`)
      expect(loadSpy).toHaveBeenCalledTimes(1)
    })

    it("only loads the video once if the fallback image fires load again", () => {
      const { image } = renderVideoTile()

      image.dispatchEvent(new Event("load"))
      image.dispatchEvent(new Event("load"))

      expect(loadSpy).toHaveBeenCalledTimes(1)
    })

    it("escapes the video URL in data-src", () => {
      const template = Handlebars.compile(`{{playVideo tile}}`)
      const result = template({
        tile: {
          source: "instagram",
          video: { standard_resolution: { url: 'https://example.com/a".mp4" onerror="alert(1)' } }
        }
      })

      expect(result).toContain('data-src="https://example.com/a&quot;.mp4&quot; onerror&#x3D;&quot;alert(1)#t=0.1"')
    })
  })

  it("renders the YouTube iframe with native lazy loading", () => {
    const template = Handlebars.compile(`{{playVideo tile}}`)
    const result = template({ tile: { source: "youtube", embed_url: "abc123" } })

    expect(result).toContain('<iframe loading="lazy"')
    expect(result).not.toContain('loading="eager"')
  })
})
