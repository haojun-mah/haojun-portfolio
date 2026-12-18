import { redirect } from "next/navigation";
import { isAuthenticated } from "@/app/lib/auth";
import WritingsEditor, { type EditorPost } from "../writings-editor";

export const metadata = {
  title: "New Writing",
  robots: { index: false, follow: false },
};

export default async function NewWritingPage() {
  const authenticated = await isAuthenticated();
  if (!authenticated) {
    // The desk index owns the login flow; it sends you back here after auth.
    redirect("/write");
  }

  const blank: EditorPost = {
    id: null,
    title: "",
    author: "Hao Jun",
    publishedAt: new Date().toISOString(),
    readTime: "",
    tags: [],
    featuredImage: "",
    content: "",
    isDraft: false,
  };

  return <WritingsEditor initialPost={blank} />;
}
