---
title: "Getting Started with the Markdown Blog"
date: "2026-12-08"
author: "Hao Jun"
tags: ["meta", "blogging"]
excerpt: "How this blog works: write a .md file, drop it in content/posts, and it publishes automatically on the next deploy."
---

# Getting Started with the Markdown Blog

This blog is powered by plain Markdown files. No database entry, no admin form — just write a `.md` file and drop it in `content/posts/`.

## The format

Every post starts with a small frontmatter block:

```yaml
---
title: "My Post Title"
date: "2026-12-08"
author: "Hao Jun"
tags: ["tag-one", "tag-two"]
excerpt: "Optional short summary shown on the blog index."
---
```

- **title** (required) — shown on the index and the post page.
- **date** (required) — used for ordering, newest first.
- **author** (optional) — defaults to "Hao Jun".
- **tags** (optional) — a list or comma-separated string.
- **excerpt** (optional) — a plain-text summary; if omitted, one is generated from the first 150 characters of the body.

Everything below the frontmatter is the post body, rendered as Markdown (GitHub-flavoured Markdown supported).

## Publishing

1. Create a file like `content/posts/my-post.md`.
2. Add the frontmatter, write your content.
3. Commit and push — it appears on the blog automatically.

That's it. **Drop a .md file here, it publishes automatically.**
