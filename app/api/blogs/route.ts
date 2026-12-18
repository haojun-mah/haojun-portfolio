import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { isAuthenticated } from "@/app/lib/auth";
import { draftDate, isDraftDate } from "@/app/lib/blogStatus";
import type { BlogData } from "@/app/(blog)/blog/create/types";

// The client's BlogData has no status field; drafts travel as status:"draft"
// alongside it in the JSON blob.
type BlogPayload = BlogData & { status?: string };

// Bad/missing dates fall back to now instead of throwing a 500. An epoch
// date means the post was saved as a draft; publishing without an explicit
// date publishes it now.
function safeDate(value: unknown, fallback: Date): Date {
  const d = new Date(value as string);
  if (Number.isNaN(d.getTime()) || d.getTime() === 0) {
    return fallback;
  }
  return d;
}

export async function POST(request: NextRequest) {
  try {
    // Check if user is authenticated
    const authenticated = await isAuthenticated();
    if (!authenticated) {
      return NextResponse.json(
        { error: "Unauthorized. Admin access required." },
        { status: 401 },
      );
    }

    const formData = await request.formData();

    // Extract blog data
    const blogDataString = formData.get("blogData") as string;
    if (!blogDataString) {
      return NextResponse.json(
        { error: "Blog data is required" },
        { status: 400 },
      );
    }

    const blogData: BlogPayload = JSON.parse(blogDataString);

    // Validate required fields
    if (!blogData.title || !blogData.author) {
      return NextResponse.json(
        { error: "Title and author are required" },
        { status: 400 },
      );
    }

    // Draft flag: server-derived so the client can't forge a published date.
    const isDraft = blogData.status === "draft";

    const createdBlog = await prisma.blog.create({
      data: {
        title: blogData.title,
        author: blogData.author,
        publishedAt: isDraft
          ? draftDate()
          : safeDate(blogData.publishedAt, new Date()),
        readTime: blogData.readTime || "5 min read",
        tags: blogData.tags || [],
        featuredImage: blogData.featuredImage || "",
        content: blogData.content,
      },
    });

    console.log("Blog created successfully:", createdBlog.id);

    return NextResponse.json(
      {
        message: "Blog Created Successfully",
        blog: createdBlog,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error creating blog:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Internal Server Error",
      },
      { status: 500 },
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const authenticated = await isAuthenticated();

    if (id) {
      // Get specific blog by ID. Drafts (publishedAt = epoch) stay admin-only.
      const blog = await prisma.blog.findUnique({
        where: { id: id },
      });

      if (!blog) {
        return NextResponse.json({ error: "Blog not found" }, { status: 404 });
      }

      if (!authenticated && isDraftDate(blog.publishedAt)) {
        return NextResponse.json(
          { error: "Blog not found" },
          { status: 404 },
        );
      }

      return NextResponse.json({ blog });
    } else {
      // Get all blogs for listing; admins also see drafts.
      const blogs = await prisma.blog.findMany({
        where: authenticated ? undefined : { publishedAt: { gt: new Date(0) } },
        orderBy: {
          publishedAt: "desc",
        },
      });

      const visible = blogs.map((blog) =>
        authenticated && isDraftDate(blog.publishedAt)
          ? { ...blog, isDraft: true }
          : blog,
      );

      return NextResponse.json({
        blogs: visible,
        count: visible.length,
      });
    }
  } catch (error) {
    console.error("Error fetching blogs:", error);
    return NextResponse.json(
      { error: "Failed to fetch blogs" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // Check if user is authenticated
    const authenticated = await isAuthenticated();
    if (!authenticated) {
      return NextResponse.json(
        { error: "Unauthorized. Admin access required." },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const blogId = searchParams.get("id");

    if (!blogId) {
      return NextResponse.json(
        { error: "Blog ID is required" },
        { status: 400 },
      );
    }

    // Check if blog exists
    const existingBlog = await prisma.blog.findUnique({
      where: { id: blogId },
    });

    if (!existingBlog) {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    // Note: For Vercel Blob we could parse the markdown string to find images
    // and delete them via @vercel/blob del() function, but for now we simply
    // delete the record to avoid unnecessary complexity/accidental deletions.

    // Delete the blog
    await prisma.blog.delete({
      where: { id: blogId },
    });

    return NextResponse.json({
      success: true,
      message: "Blog deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting blog:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to delete blog",
      },
      { status: 500 },
    );
  }
}

