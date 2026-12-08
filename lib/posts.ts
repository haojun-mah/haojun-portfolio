import fs from "fs";
import path from "path";
import matter from "gray-matter";

const POSTS_DIR = path.join(process.cwd(), "content", "posts");

export interface MarkdownPost {
  slug: string;
  title: string;
  author: string;
  date: string;
  tags: string[];
  excerpt: string;
  readTime: string;
  content: string;
}

function readingTimeMinutes(text: string): number {
  const words = text
    .replace(/!\[.*?\]\(.*?\)/g, "")
    .replace(/[#>*_`~\-]/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

function deriveExcerpt(text: string, frontmatterExcerpt?: string): string {
  if (frontmatterExcerpt) return frontmatterExcerpt;

  // Strip markdown syntax for a plain-text preview, matching the DB blog look.
  let plain = text.replace(/!\[.*?\]\(.*?\)/g, "");
  plain = plain.replace(/\[(.*?)\]\(.*?\)/g, "$1");
  plain = plain.replace(/#+\s/g, "");
  plain = plain.replace(/(\*|_)/g, "");
  plain = plain.trim();

  return plain.length > 150 ? plain.substring(0, 150) + "..." : plain || "No preview available...";
}

function normalizeTags(tags: unknown): string[] {
  if (Array.isArray(tags)) return tags.map(String).filter(Boolean);
  if (typeof tags === "string") {
    return tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

function stripLeadingTitleHeading(content: string, title: string): string {
  // The page renders the title as its H1, so a body that repeats it would duplicate it.
  const match = content.match(/^\s*#\s+(.+?)\s*\n/);
  if (!match) return content;
  return match[1].trim().toLowerCase() === title.trim().toLowerCase()
    ? content.slice(match[0].length).replace(/^\s*\n/, "")
    : content;
}

function parsePost(fileName: string): MarkdownPost | null {
  const slug = fileName.replace(/\.md$/, "");
  const filePath = path.join(POSTS_DIR, fileName);

  let raw: string;
  try {
    raw = fs.readFileSync(filePath, "utf8");
  } catch {
    return null;
  }

  try {
    const { data, content } = matter(raw);

    const title = typeof data.title === "string" && data.title.trim() ? data.title.trim() : slug;
    const parsedDate =
      data.date instanceof Date
        ? data.date
        : typeof data.date === "string" && data.date
          ? new Date(data.date)
          : new Date();
    const date = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();
    const author = typeof data.author === "string" && data.author ? data.author : "Hao Jun";
    const tags = normalizeTags(data.tags);
    const body = stripLeadingTitleHeading(content, title);
    const excerpt = deriveExcerpt(body, typeof data.excerpt === "string" ? data.excerpt : undefined);
    const readTime = `${readingTimeMinutes(body)} mins`;

    return { slug, title, author, date, tags, excerpt, readTime, content: body };
  } catch (err) {
    console.error(`Error parsing markdown post ${fileName}:`, err);
    return null;
  }
}

export function getAllPosts(): MarkdownPost[] {
  if (!fs.existsSync(POSTS_DIR)) return [];

  return fs
    .readdirSync(POSTS_DIR)
    .filter((f) => f.endsWith(".md") && !f.startsWith("_") && f.toLowerCase() !== "readme.md")
    .map(parsePost)
    .filter((p): p is MarkdownPost => p !== null)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export function getPostBySlug(slug: string): MarkdownPost | null {
  // Only plain filenames are valid slugs, which blocks path traversal.
  if (!/^[a-zA-Z0-9._-]+$/.test(slug) || slug.includes("..")) return null;
  // Match the listing filter so README and _partials never become posts.
  if (slug.startsWith("_") || slug.toLowerCase() === "readme") return null;
  return parsePost(`${slug}.md`);
}
