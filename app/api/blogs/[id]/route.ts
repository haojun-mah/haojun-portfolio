import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { isAuthenticated } from "../../../lib/auth";
import { draftDate, isDraftDate } from "../../../lib/blogStatus";

// Bad/missing dates fall back to the existing value instead of throwing a 500.
function safeDate(value: unknown, fallback: Date): Date {
  const d = new Date(value as string);
  return Number.isNaN(d.getTime()) ? fallback : d;
}

// Resolving the date when publishing: an absent/invalid/epoch date means
// "publish now" for a draft, or "keep the existing date" for a live post.
function publishDate(value: unknown, existing: Date): Date {
  const d = new Date(value as string);
  if (Number.isNaN(d.getTime()) || d.getTime() === 0) {
    return isDraftDate(existing) ? new Date() : existing;
  }
  return d;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const authenticated = await isAuthenticated();

    const blog = await prisma.blog.findUnique({
      where: { id },
    });

    if (!blog) {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    // Drafts (publishedAt = epoch) are only visible to the admin.
    if (!authenticated && isDraftDate(blog.publishedAt)) {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    return NextResponse.json({
      blog: blog,
    });
  } catch (error) {
    console.error("Error retrieving blog:", error);
    return NextResponse.json(
      { error: "Failed to retrieve blog" },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const authenticated = await isAuthenticated();
    if (!authenticated) {
      return NextResponse.json(
        { error: "Unauthorized. Admin access required." },
        { status: 401 },
      );
    }

    const { id } = await params;
    const body = await request.json();

    if (!body.title || !body.author) {
      return NextResponse.json(
        { error: "Title and author are required" },
        { status: 400 },
      );
    }

    const existing = await prisma.blog.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    // Draft flag: server-derived so the client can't forge a published date.
    const isDraft = body.status === "draft";

    const updated = await prisma.blog.update({
      where: { id },
      data: {
        title: body.title,
        author: body.author,
        publishedAt: isDraft
          ? draftDate()
          : publishDate(body.publishedAt, existing.publishedAt),
        readTime: body.readTime || existing.readTime,
        tags: Array.isArray(body.tags) ? body.tags : existing.tags,
        featuredImage:
          typeof body.featuredImage === "string"
            ? body.featuredImage
            : existing.featuredImage,
        content: body.content ?? existing.content,
      },
    });

    return NextResponse.json({
      message: "Blog updated successfully",
      blog: updated,
    });
  } catch (error) {
    console.error("Error updating blog:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to update blog",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    // Check if user is authenticated
    const authenticated = await isAuthenticated();
    if (!authenticated) {
      return NextResponse.json(
        { error: "Unauthorized. Admin access required." },
        { status: 401 },
      );
    }

    const { id } = await params;

    // Check if blog exists
    const existingBlog = await prisma.blog.findUnique({
      where: { id },
    });

    if (!existingBlog) {
      return NextResponse.json({ error: "Blog not found" }, { status: 404 });
    }

    // Delete the blog
    await prisma.blog.delete({
      where: { id },
    });

    console.log(`Blog deleted successfully: ${id}`);

    return NextResponse.json({
      success: true,
      message: "Blog deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting blog:", error);
    return NextResponse.json(
      { error: "Failed to delete blog" },
      { status: 500 },
    );
  }
}
