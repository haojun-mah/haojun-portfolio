import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/app/lib/prisma";
import { getAllPosts, getPostBySlug } from "@/lib/posts";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Enable static generation and caching
export const revalidate = 60; // Revalidate every 60 seconds
export const dynamicParams = true; // Allow new dynamic routes

// Generate static params for markdown posts plus existing DB blogs
export async function generateStaticParams() {
  const markdownParams = getAllPosts().map((post) => ({ id: post.slug }));

  try {
    const blogs = await prisma.blog.findMany({
      select: { id: true },
      take: 10, // Limit to most recent 10 blogs for build time
    });

    return [...markdownParams, ...blogs.map((blog) => ({ id: blog.id }))];
  } catch (error) {
    console.error("Error generating static params:", error);
    return markdownParams;
  }
}

export interface BlogData {
  id: string;
  title: string;
  author: string;
  publishedAt: string;
  readTime: string;
  tags: string[];
  featuredImage: string;
  content: string;
}

// Generate metadata for SEO
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;

  // Markdown posts win over DB rows for the same slug.
  const markdownPost = getPostBySlug(resolvedParams.id);
  if (markdownPost) {
    return {
      title: markdownPost.title,
      description: markdownPost.excerpt,
      openGraph: {
        title: markdownPost.title,
        description: markdownPost.excerpt,
        type: "article",
        publishedTime: markdownPost.date,
      },
    };
  }

  try {
    const blog = await prisma.blog.findUnique({
      where: { id: resolvedParams.id },
    });

    if (!blog) {
      return {
        title: "Blog Not Found",
        description: "The requested blog post could not be found.",
      };
    }

    return {
      title: blog.title,
      description: `By ${blog.author} - ${blog.readTime}`,
      openGraph: {
        title: blog.title,
        description: `By ${blog.author} - ${blog.readTime}`,
        images: blog.featuredImage ? [blog.featuredImage] : [],
      },
    };
  } catch {
    return {
      title: "Blog",
      description: "Blog post",
    };
  }
}

// Server component for dynamic blog page
export default async function BlogReadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;
  let blog: BlogData | null = null;

  // Markdown posts resolve first; everything else falls through to the DB.
  const markdownPost = getPostBySlug(resolvedParams.id);
  if (markdownPost) {
    blog = {
      id: markdownPost.slug,
      title: markdownPost.title,
      author: markdownPost.author,
      publishedAt: markdownPost.date,
      readTime: markdownPost.readTime,
      tags: markdownPost.tags,
      featuredImage: "",
      content: markdownPost.content,
    };
  }

  try {
    if (!blog) {
      const blogData = await prisma.blog.findUnique({
        where: { id: resolvedParams.id },
      });

      if (!blogData) {
        notFound(); // This will show the 404 page
      }

      blog = {
        id: blogData.id,
        title: blogData.title,
        author: blogData.author,
        publishedAt: blogData.publishedAt.toISOString(),
        readTime: blogData.readTime,
        tags: blogData.tags,
        featuredImage: blogData.featuredImage,
        content: blogData.content,
      };
    }
  } catch (error) {
    console.error("Error fetching blog:", error);
    notFound();
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  if (!blog) {
    notFound();
  }

  return (
    <main className="theme-light font-geist min-h-screen bg-background text-foreground">
      <article className="max-w-3xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20 pb-24 sm:pb-28">
        {/* Navigation */}
        <Link
          href="/blog"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8 sm:mb-10"
        >
          ← Back to blog
        </Link>

        {/* Header */}
        <header className="border-b border-border pb-8 sm:pb-10 mb-10 sm:mb-12">
          {/* Tags */}
          {blog.tags && blog.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-5">
              {blog.tags.map((tag, index) => (
                <span
                  key={index}
                  className="px-2 py-0.5 border border-border text-muted-foreground rounded text-xs"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Title */}
          <h1 className="font-newsreader text-3xl sm:text-4xl md:text-5xl font-bold leading-tight tracking-tighter">
            {blog.title}
          </h1>

          {/* Meta Information */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground mt-5">
            <span>
              <span className="text-foreground">{blog.author}</span>
            </span>
            <span aria-hidden>·</span>
            <time>{formatDate(blog.publishedAt)}</time>
            {blog.readTime && (
              <>
                <span aria-hidden>·</span>
                <span>{blog.readTime}</span>
              </>
            )}
          </div>

          {/* Featured Image */}
          {blog.featuredImage && (
            <div className="mt-8">
              <img
                src={blog.featuredImage}
                alt={blog.title}
                className="w-full h-64 md:h-96 object-cover rounded-lg border border-border"
              />
            </div>
          )}
        </header>

        {/* Content */}
        <div className="blog-prose">
          {blog.content ? (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {blog.content}
            </ReactMarkdown>
          ) : (
            <p className="text-muted-foreground italic">
              No content available for this blog post.
            </p>
          )}
        </div>

        {/* Footer */}
        <footer className="mt-16 pt-8 border-t border-border flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            Published by <span className="text-foreground">{blog.author}</span>{" "}
            on {formatDate(blog.publishedAt)}
          </p>
          <Link
            href="/blog"
            className="px-5 py-2.5 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition"
          >
            More posts
          </Link>
        </footer>
      </article>
    </main>
  );
}
