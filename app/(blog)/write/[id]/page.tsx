import { notFound, redirect } from "next/navigation";
import { prisma } from "@/app/lib/prisma";
import { isAuthenticated } from "@/app/lib/auth";
import { isDraftDate } from "@/app/lib/blogStatus";
import WritingsEditor, { type EditorPost } from "../writings-editor";

export const metadata = {
  title: "Edit Writing",
  robots: { index: false, follow: false },
};

// /write/[id] — the editor for one DB writing. Markdown-file posts from
// content/posts are git-versions; they are not editable here on purpose.
export default async function EditWritingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const authenticated = await isAuthenticated();
  if (!authenticated) {
    redirect("/write");
  }

  const { id } = await params;

  let blog;
  try {
    blog = await prisma.blog.findUnique({ where: { id } });
  } catch {
    blog = null;
  }

  if (!blog) notFound();

  const initialPost: EditorPost = {
    id: blog.id,
    title: blog.title,
    author: blog.author,
    publishedAt: blog.publishedAt.toISOString(),
    readTime: blog.readTime,
    tags: blog.tags,
    featuredImage: blog.featuredImage,
    content: blog.content,
    isDraft: isDraftDate(blog.publishedAt),
  };

  return <WritingsEditor initialPost={initialPost} />;
}
