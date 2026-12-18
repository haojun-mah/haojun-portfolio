import React from "react";
import Link from "next/link";
import { BlogData } from "./create/types";
import { prisma } from "@/app/lib/prisma";
import { getAllPosts, MarkdownPost } from "@/lib/posts";
import { Metadata } from "next";

// Enable caching for better performance
export const revalidate = 30; // Revalidate every 30 seconds

// Add metadata for better SEO
export const metadata: Metadata = {
  title: "Blog - Hao Jun's Portfolio",
  description: "The writing and thoughts of Hao Jun",
  openGraph: {
    title: "Blog - Hao Jun's Portfolio",
    description: "The writing and thoughts of Hao Jun",
    type: "website",
  },
};

interface BlogListItem extends BlogData {
  id: string;
}

function markdownToListItem(post: MarkdownPost): BlogListItem {
  return {
    id: post.slug,
    title: post.title,
    author: post.author,
    publishedAt: post.date,
    readTime: post.readTime,
    tags: post.tags,
    featuredImage: "",
    content: post.content,
  };
}

// Server component - no useState, useEffect needed
export default async function BlogList() {
  let blogs: BlogListItem[] = [];
  let error = "";

  try {
    // Fetch blogs with optimized query
    const blogData = await prisma.blog.findMany({
      where: {
        // Drafts (publishedAt = epoch) never appear on the public listing.
        publishedAt: { gt: new Date(0) },
      },
      select: {
        id: true,
        title: true,
        author: true,
        publishedAt: true,
        readTime: true,
        tags: true,
        featuredImage: true,
        content: true,
      },
      orderBy: {
        publishedAt: "desc",
      },
      // Add pagination if you have many blogs
      // take: 20,
    });

    blogs = blogData.map((blog) => ({
      id: blog.id,
      title: blog.title,
      author: blog.author,
      publishedAt: blog.publishedAt.toISOString(),
      readTime: blog.readTime,
      tags: blog.tags,
      featuredImage: blog.featuredImage,
      content: blog.content,
    }));
  } catch (err) {
    // No DATABASE_URL locally (and an empty DB in prod) is expected — the
    // markdown pipeline is the blog now. Only surface the error when there
    // is nothing at all to show.
    console.error("Error fetching blogs:", err);
    error = "Failed to load blogs. Please try again later.";
  }

  // Merge in Markdown-file posts; the DB failure above doesn't hide them.
  const mdPosts = getAllPosts().map(markdownToListItem);
  blogs = [...mdPosts, ...blogs].sort(
    (a, b) =>
      new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  );

  const formatDate = (dateString: string): string => {
    try {
      return new Date(dateString).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch {
      return "Invalid date";
    }
  };

  const getExcerpt = (content: string): string => {
    if (!content) return "No preview available";

    // Plain-text teaser from the markdown body: strip images, links,
    // headings, emphasis, then cap the length.
    let plainText = content.replace(/!\[.*?\]\(.*?\)/g, "");
    plainText = plainText.replace(/\[(.*?)\]\(.*?\)/g, "$1");
    plainText = plainText.replace(/#+\s/g, "");
    plainText = plainText.replace(/(\*|_|`)/g, "");
    plainText = plainText.replace(/\s+/g, " ").trim();

    return plainText.length > 160
      ? plainText.substring(0, 160) + "..."
      : plainText || "No preview available";
  };

  const isEmpty = blogs.length === 0;

  return (
    <main className="theme-light font-geist min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20 pb-24 sm:pb-28">
        {/* Back link, plain text like the HTML homepage nav */}
        <nav className="mb-10 text-center">
          <Link
            href="/home"
            className="text-muted-foreground hover:text-foreground hover:underline underline-offset-4 transition-colors"
          >
            home
          </Link>
        </nav>

        {/* Header */}
        <header className="border-b border-border pb-8 sm:pb-10">
          <h1 className="font-newsreader text-2xl sm:text-3xl md:text-4xl font-bold leading-tight tracking-tighter text-left">
            My Ramblings
          </h1>
        </header>

        {isEmpty && (
          <p className="py-12 text-muted-foreground">no posts yet</p>
        )}

        {/* Post list — one article per line, title over a faded teaser */}
        {blogs.length > 0 && (
          <div>
            {blogs.map((blog) => (
              <article
                key={blog.id}
                className="group border-b border-border py-6 sm:py-8"
              >
                <h2 className="font-newsreader text-lg sm:text-xl font-semibold tracking-tight">
                  <Link
                    href={`/blog/${blog.id}`}
                    className="hover:text-primary hover:underline underline-offset-4 decoration-border transition-colors"
                  >
                    {blog.title}
                  </Link>
                </h2>
                <p className="text-muted-foreground text-sm leading-relaxed mt-2 excerpt-fade">
                  {getExcerpt(blog.content)}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
