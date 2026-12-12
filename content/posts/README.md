# Blog posts

Drop a `.md` file here and it publishes automatically on the blog.

## Format

Each file needs a small frontmatter block at the top:

```yaml
---
title: "My Post Title"
date: "2026-12-08"
author: "Hao Jun"          # optional, defaults to "Hao Jun"
tags: ["tag-one", "tag-two"] # optional
excerpt: "Short summary"     # optional, auto-generated from the body if omitted
---
```

Everything below the frontmatter is the post body, written in Markdown.

## Rules

- File name becomes the URL: `my-post.md` → `/blog/my-post`.
- `title` and `date` are required; everything else is optional.
- Posts are sorted by date, newest first.
- Files starting with `_` are ignored, and this README is not published.
