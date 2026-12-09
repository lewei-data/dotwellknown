---
title: Videos
description: Where video content lives and how it is embedded.
---

# Videos

This site does not host video files.

That is not laziness. It is three specific constraints compounding:

**Storage.** Cloudflare Pages caps a single file at 25 MiB, roughly 1–2 minutes of 1080p. A five-minute video exceeds it, and drag-and-drop uploads skip oversized files silently.

**Terms of service.** Cloudflare's service terms restrict the free CDN to serving web pages and APIs. Serving video or large files directly from the CDN is prohibited, and Cloudflare may throttle it or redirect the content to a "this content has been restricted" notice (see [Delivering Videos with Cloudflare](https://developers.cloudflare.com/fundamentals/reference/policies-compliances/delivering-videos-with-cloudflare/)). The sanctioned path is Stream, Images or R2 — different products, not Pages.

**Access from mainland China.** Cloudflare has no points of presence in mainland China. For high-volume content like video, routing through overseas nodes measurably degrades the experience.

## So where does video live

On a platform, with this site handling embedding and indexing.

There is a side benefit: platforms have their own recommendation systems. The same piece of content is "distributed" on a platform and merely "stored" on your own site. For an audience still being built, the former matters far more.

## How to embed

Bilibili, Douyin and YouTube all provide iframe embeds. For Bilibili, once you have the `aid` or `bvid`:

```html
<iframe
  src="https://player.bilibili.com/player.html?bvid=BV1xxxxxxxxx&page=1"
  scrolling="no"
  frameborder="0"
  allowfullscreen="true"
  style="width:100%;aspect-ratio:16/9;border:none;">
</iframe>
```

VitePress renders raw HTML in Markdown as-is.

## Current state of this page

There are no videos yet.

When the first one ships, this becomes a list: one title, one factual summary, one embed per entry. The summary must be factual, because AI crawlers cannot see video frames — all they can read is that paragraph.

**Video is invisible to machines, so the value of a video page rests entirely on the text beside it.** Worth remembering.

## Planned directions

In priority order:

1. **Agent Card walkthrough** — deploy a card from scratch, verify each step on the command line
2. **GEO audit demo** — take a real site and go item by item through why AI cannot read it
3. **Protocol comparison** — the call flows of A2A and MCP, visualised to show the difference

If you want a particular direction covered, [open an issue on GitHub](https://github.com/lewei-data/dotwellknown/issues).
