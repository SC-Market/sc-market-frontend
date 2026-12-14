import { describe, expect, it } from "vitest"
import { youTubeVideoId } from "../markdownSchema"

const ID = "dQw4w9WgXcQ"

describe("youTubeVideoId", () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?v=${ID}&t=42`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://www.youtube-nocookie.com/watch?v=${ID}`,
    `https://youtube-nocookie.com/watch?v=${ID}`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abc`,
    `http://WWW.YouTube.com/watch?v=${ID}`,
  ])("accepts %s", (href) => {
    expect(youTubeVideoId(href)).toBe(ID)
  })

  it.each([
    `https://youtube.com.evil.example/watch?v=${ID}`,
    `https://notyoutube.com/watch?v=${ID}`,
    `https://evil.example/youtube.com?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}`,
    `https://user@www.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com:8443/watch?v=${ID}`,
    `javascript://www.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}/extra`,
    "https://www.youtube.com/watch?v=abc123",
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ1",
    "https://www.youtube.com/watch?v=../../x?a=1",
    "https://www.youtube.com/watch?v=dQw4w9W%2FXcQ",
    "https://www.youtube.com/watch",
    "not a url",
    undefined,
    42,
  ])("rejects %s", (href) => {
    expect(youTubeVideoId(href)).toBeNull()
  })
})
