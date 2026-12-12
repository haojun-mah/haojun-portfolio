# Blog design critique log

Running log of design-review rounds on the markdown blog (PR #9, branch
`markdown-blog`). Newest last.

## Round 3 — one-line index, HTML-homepage look

- Index trimmed to a single title; one article per line (date + title).
- Blog pages switched to the hand-written HTML homepage's voice: Times New
  Roman, 16px/1.5, max-w-3xl measure, centred headings.
- Bottom dock navbar hidden on blog pages; plain text links instead
  ("home | all posts"). Byline and read-time dropped; no periods in chrome.

## Round 4 — teaser rows

- Index header renamed to "Hao Jun's Ramblings"; row dates removed.
- Each row gained a teaser: first ~160 chars of the post body, markdown
  stripped, clamped to two lines (`.excerpt-fade`), fading to transparent at
  the end via a CSS mask.

## Round 5 — header, size, alignment

- Header shortened from "Hao Jun's Ramblings" to "My Ramblings".
- Base type on blog pages stepped down from 16px to 15px (`.9375rem`) —
  both the page shell (`.theme-light .font-geist`) and the article body
  (`.blog-prose`) — keeping the same 1.5 line-height.
- Headings are no longer force-centred: the `.theme-light h1` centering rule
  was removed, and the index h1 is explicitly left-aligned. Titles sit flush
  left with the row text; article headings were already left-aligned.
- Verified in the compiled stylesheet (`.9375rem` ships, centering rule gone).
