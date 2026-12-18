// Shared blog-shape helpers. The API routes and the editor both key drafts
// off publishedAt = epoch, so the definition lives in exactly one place.

export function isDraftDate(publishedAt: string | Date): boolean {
  const time =
    typeof publishedAt === "string"
      ? new Date(publishedAt).getTime()
      : publishedAt.getTime();
  return time === 0;
}

export function draftDate(): Date {
  return new Date(0);
}

export type BlogStatus = "draft" | "published";
