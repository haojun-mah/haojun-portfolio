import React from "react";
import Link from "next/link";
import Image from "next/image";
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
    console.error("Error fetching blogs:", err);
    error = "Failed to load blogs. Please try again later.";
  }

  // Merge in Markdown-file posts; the DB failure above doesn't hide them.
  const mdPosts = getAllPosts().map(markdownToListItem);
  blogs = [...mdPosts, ...blogs].sort(
    (a, b) =>
      new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  );

  const getExcerpt = (content: string): string => {
    if (!content) return "No preview available...";

    // Simple basic text extraction from markdown string
    // remove markdown image links
    let plainText = content.replace(/!\[.*?\]\(.*?\)/g, "");
    // remove standard links
    plainText = plainText.replace(/\[(.*?)\]\(.*?\)/g, "$1");
    // remove markdown headers
    plainText = plainText.replace(/#+\s/g, "");
    // remove bold/italic
    plainText = plainText.replace(/(\*|_)/g, "");

    plainText = plainText.trim();

    return plainText.length > 150
      ? plainText.substring(0, 150) + "..."
      : plainText || "No preview available...";
  };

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

  // Only block on the DB error when there is nothing else to show.
  if (error && blogs.length === 0) {
    return (
      <main className="theme-light font-geist min-h-screen bg-background text-foreground">
        <div className="max-w-7xl px-4 sm:px-6 mx-auto pt-16 sm:pt-20 pb-12 sm:pb-16">
          <h1 className="font-newsreader text-3xl sm:text-4xl md:text-5xl font-bold tracking-tighter">
            Blog
          </h1>
          <p className="text-destructive mt-4">{error}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="theme-light font-geist min-h-screen bg-background text-foreground">
      <div className="max-w-7xl px-4 sm:px-6 mx-auto pt-16 sm:pt-20 pb-24 sm:pb-28">
        {/* Header */}
        <header className="space-y-4 sm:space-y-6 border-b border-border pb-8 sm:pb-10">
          <h1 className="font-newsreader text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold leading-tight tracking-tighter">
            Blog
          </h1>
          <p className="text-base sm:text-xl text-muted-foreground max-w-prose">
            Hao Jun&apos;s Ramblings and Thoughts
          </p>
          <p className="text-sm text-muted-foreground">
            {blogs.length} {blogs.length === 1 ? "post" : "posts"} published
          </p>
        </header>

        {/* Post list */}
        {blogs.length === 0 ? (
          <div className="py-12" />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-12">
            {blogs.map((blog) => (
              <article
                key={blog.id}
                className="group border-b border-border py-8 sm:py-10"
              >
                {/* Featured Image */}
                {blog.featuredImage && (
                  <Link
                    href={`/blog/${blog.id}`}
                    className="block relative h-48 mb-6 overflow-hidden rounded-lg border border-border"
                  >
                    <Image
                      src={blog.featuredImage}
                      alt={blog.title}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    />
                  </Link>
                )}

                {/* Meta */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-muted-foreground">
                  <time>{formatDate(blog.publishedAt)}</time>
                  {blog.readTime && (
                    <>
                      <span aria-hidden>·</span>
                      <span>{blog.readTime}</span>
                    </>
                  )}
                  <span aria-hidden>·</span>
                  <span>{blog.author}</span>
                </div>

                {/* Title */}
                <h2 className="font-newsreader text-2xl sm:text-3xl font-semibold tracking-tight mt-3">
                  <Link
                    href={`/blog/${blog.id}`}
                    className="hover:text-primary transition-colors"
                  >
                    {blog.title}
                  </Link>
                </h2>

                {/* Excerpt */}
                <p className="text-muted-foreground text-sm sm:text-base leading-relaxed mt-3 max-w-prose">
                  {getExcerpt(blog.content)}
                </p>

                {/* Tags */}
                {blog.tags && blog.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-4">
                    {blog.tags.slice(0, 3).map((tag, index) => (
                      <span
                        key={index}
                        className="px-2 py-0.5 border border-border text-muted-foreground rounded text-xs"
                      >
                        {tag}
                      </span>
                    ))}
                    {blog.tags.length > 3 && (
                      <span className="px-2 py-0.5 text-muted-foreground rounded text-xs">
                        +{blog.tags.length - 3} more
                      </span>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
