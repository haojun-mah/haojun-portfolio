"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export interface EditorPost {
  id: string | null; // null = new post
  title: string;
  author: string;
  publishedAt: string; // ISO date (yyyy-mm-dd for the input)
  readTime: string;
  tags: string[];
  featuredImage: string;
  content: string;
  isDraft: boolean;
}

interface WritingsEditorProps {
  initialPost: EditorPost;
}

type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

const TOOLBAR: Array<{
  label: string;
  title: string;
  wrap?: [string, string];
  prefix?: string;
  block?: boolean;
}> = [
  { label: "B", title: "Bold (⌘B)", wrap: ["**", "**"] },
  { label: "I", title: "Italic (⌘I)", wrap: ["_", "_"] },
  { label: "H", title: "Heading", prefix: "## ", block: true },
  { label: "❝", title: "Quote", prefix: "> ", block: true },
  { label: "•", title: "List", prefix: "- ", block: true },
  { label: "1.", title: "Numbered list", prefix: "1. ", block: true },
  { label: "</>", title: "Code", wrap: ["`", "`"] },
  { label: "🔗", title: "Link (⌘K)", wrap: ["[", "](https://)"] },
  { label: "🖼", title: "Image — uploads to Vercel Blob" },
];

function slugify(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function countWords(text: string): number {
  const words = text
    .replace(/[#>*_`~\-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  return words.length;
}

export default function WritingsEditor({ initialPost }: WritingsEditorProps) {
  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageRangeRef = useRef<{ start: number; end: number } | null>(null);

  const [post, setPost] = useState<EditorPost>(initialPost);
  const [slug, setSlug] = useState(slugify(initialPost.title));
  const [slugLocked, setSlugLocked] = useState(initialPost.id !== null);
  // The DB identifies writings by id; the slug is display-only (derived from
  // the title, editable for future URL use) and is never sent to the API.
  const [status, setStatus] = useState<"draft" | "published">(
    initialPost.isDraft ? "draft" : "published",
  );
  const [tagDraft, setTagDraft] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<"off" | "split" | "only">("off");
  const [featuredUploading, setFeaturedUploading] = useState(false);

  const isExisting = initialPost.id !== null;

  // handleKeyDown needs the latest save closure; a ref avoids a stale one.
  const saveRef = useRef<(asStatus: "draft" | "published") => Promise<void>>(
    async () => {},
  );

  const markDirty = useCallback(() => setSaveState("dirty"), []);

  const setField = <K extends keyof EditorPost>(key: K, value: EditorPost[K]) => {
    setPost((prev) => ({ ...prev, [key]: value }));
    markDirty();
  };

  // Warn before losing unsaved edits.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (saveState === "dirty" || saveState === "error") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [saveState]);

  const insertMarkdown = useCallback(
    (wrap?: [string, string], prefix?: string, block?: boolean) => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      const { selectionStart: start, selectionEnd: end, value } = textarea;
      let insert: string;
      let caretFrom: number;
      let caretTo: number;

      if (wrap) {
        const selected = value.slice(start, end) || "text";
        insert = `${wrap[0]}${selected}${wrap[1]}`;
        caretFrom = start + wrap[0].length;
        caretTo = caretFrom + selected.length;
      } else {
        // Prefix at line start.
        const lineStart = value.lastIndexOf("\n", start - 1) + 1;
        const selected = value.slice(lineStart, end);
        insert = `${prefix ?? ""}${selected}`;
        caretFrom = lineStart + (prefix ?? "").length;
        caretTo = caretFrom + selected.length;
      }

      const next = value.slice(0, start) + insert + value.slice(end);
      setField("content", next);
      requestAnimationFrame(() => {
        textarea.focus();
        textarea.setSelectionRange(caretFrom, caretTo);
      });
    },
    // markDirty is stable; setField is inline but only touches state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const uploadImage = useCallback(
    async (file: File, range: { start: number; end: number }) => {
      const placeholder = `![uploading ${file.name}…]()`;
      const textarea = textareaRef.current;
      const apply = (text: string) => {
        setField("content", text);
        if (textarea) {
          const pos = range.start + text.slice(range.start).indexOf(")") + 1;
          requestAnimationFrame(() => textarea.setSelectionRange(pos, pos));
        }
      };

      const value = textareaRef.current?.value ?? "";
      apply(value.slice(0, range.start) + placeholder + value.slice(range.end));

      try {
        const res = await fetch(
          `/api/upload?filename=${encodeURIComponent(file.name)}`,
          { method: "POST", body: file },
        );
        if (!res.ok) throw new Error(`Upload failed (${res.status})`);
        const data = await res.json();
        const current = textareaRef.current?.value ?? "";
        apply(current.replace(placeholder, `![${file.name}](${data.url})`));
      } catch (err) {
        const current = textareaRef.current?.value ?? "";
        apply(current.replace(placeholder, `![upload failed: ${file.name}]()`));
        setError(err instanceof Error ? err.message : "Image upload failed");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const meta = e.metaKey || e.ctrlKey;
    if (!meta) return;

    const key = e.key.toLowerCase();
    if (key === "b") {
      e.preventDefault();
      insertMarkdown(["**", "**"]);
    } else if (key === "i") {
      e.preventDefault();
      insertMarkdown(["_", "_"]);
    } else if (key === "k") {
      e.preventDefault();
      insertMarkdown(["[", "](https://)"]);
    } else if (key === "s") {
      e.preventDefault();
      void saveRef.current(status);
    }
  };

  const save = async (asStatus: "draft" | "published") => {
    if (!post.title.trim()) {
      setError("A title is required before saving.");
      return;
    }
    if (!post.content.trim()) {
      setError("Write something before saving.");
      return;
    }

    setSaveState("saving");
    setError("");

    try {
      const payload = {
        title: post.title,
        author: post.author || "Hao Jun",
        publishedAt: status === "published" && post.publishedAt
          ? new Date(post.publishedAt).toISOString()
          : new Date().toISOString(),
        readTime:
          post.readTime ||
          `${Math.max(1, Math.round(countWords(post.content) / 200))} min read`,
        tags: post.tags,
        featuredImage: post.featuredImage,
        content: post.content,
        status: asStatus,
      };

      const res = await fetch(
        isExisting ? `/api/blogs/${initialPost.id}` : "/api/blogs",
        (() => {
          // POST takes FormData {blogData} (route parses request.formData());
          // PATCH takes JSON. Sending the JSON header on POST made the route
          // reject the body before parsing.
          if (isExisting) {
            return {
              method: "PATCH" as const,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            };
          }
          const fd = new FormData();
          fd.append("blogData", JSON.stringify(payload));
          return { method: "POST" as const, body: fd };
        })(),
      );

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");

      setPost((prev) => ({ ...prev, publishedAt: payload.publishedAt }));
      setStatus(asStatus);
      setSaveState("saved");
      setLastSaved(new Date());

      if (!isExisting && data.blog?.id) {
        // New post: swap the URL to the edit route without a reload.
        window.history.replaceState(null, "", `/write/${data.blog.id}`);
      }
      router.refresh();
    } catch (err) {
      setSaveState("error");
      setError(err instanceof Error ? err.message : "Save failed");
    }
  };

  saveRef.current = save;

  const addTag = () => {
    const tag = tagDraft.trim();
    if (tag && !post.tags.includes(tag)) {
      setField("tags", [...post.tags, tag]);
    }
    setTagDraft("");
  };

  const uploadFeatured = async (file: File) => {
    setFeaturedUploading(true);
    setError("");
    try {
      const res = await fetch(
        `/api/upload?filename=${encodeURIComponent(file.name)}`,
        { method: "POST", body: file },
      );
      if (!res.ok) throw new Error("Featured image upload failed");
      const data = await res.json();
      setField("featuredImage", data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setFeaturedUploading(false);
    }
  };

  const wordCount = useMemo(() => countWords(post.content), [post.content]);
  const saveLabel =
    saveState === "saving"
      ? "saving…"
      : saveState === "saved"
        ? `saved ${lastSaved?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
        : saveState === "error"
          ? "save failed"
          : saveState === "dirty"
            ? "unsaved edits"
            : isExisting
              ? "no changes"
              : "new writing";

  const previewNode = (
    <div className="editor-preview blog-prose border border-border bg-background p-6 overflow-y-auto">
      {post.content.trim() ? (
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{post.content}</ReactMarkdown>
      ) : (
        <p className="text-muted-foreground italic">nothing to preview yet</p>
      )}
    </div>
  );

  return (
    <div className="writings-editor font-editor">
      {/* ── Top chrome: word count, save state, actions ─────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-foreground bg-background px-4 py-2.5 text-sm">
        <div className="flex items-center gap-4 font-editor-mono text-xs uppercase tracking-wider">
          <span>{wordCount} words</span>
          <span
            className={
              saveState === "error"
                ? "text-destructive"
                : saveState === "dirty"
                  ? "opacity-70"
                  : "opacity-50"
            }
          >
            {saveLabel}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex border border-foreground">
            {(["off", "split", "only"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPreview(mode)}
                className={`px-2.5 py-1 font-editor-mono text-xs uppercase tracking-wider transition-colors ${
                  preview === mode
                    ? "bg-foreground text-background"
                    : "hover:bg-muted"
                }`}
              >
                {mode === "off" ? "write" : mode}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => save("draft")}
            disabled={saveState === "saving"}
            className="border border-foreground px-3 py-1 font-editor-mono text-xs uppercase tracking-wider hover:bg-muted disabled:opacity-40"
          >
            Save draft
          </button>
          <button
            type="button"
            onClick={() => save("published")}
            disabled={saveState === "saving"}
            className="border-2 border-foreground bg-foreground px-3 py-1 font-editor-mono text-xs uppercase tracking-wider text-background hover:opacity-85 disabled:opacity-40"
          >
            {status === "published" ? "Update" : "Publish"}
          </button>
        </div>
      </div>

      {error && (
        <div className="border-b border-destructive bg-destructive/10 px-4 py-2 font-editor-mono text-xs uppercase tracking-wider text-destructive">
          {error}
        </div>
      )}

      {/* ── Markdown toolbar ────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-px border-b-2 border-foreground bg-background">
        {TOOLBAR.map((item) => (
          <button
            key={item.label}
            type="button"
            title={item.title}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (item.label === "🖼") {
                imageRangeRef.current = {
                  start: textareaRef.current?.selectionStart ?? 0,
                  end: textareaRef.current?.selectionEnd ?? 0,
                };
                fileInputRef.current?.click();
                return;
              }
              insertMarkdown(item.wrap, item.prefix, item.block);
            }}
            className="flex h-8 min-w-8 items-center justify-center border-r border-border px-2 font-editor-mono text-sm hover:bg-muted"
          >
            {item.label}
          </button>
        ))}
        <span className="ml-auto hidden px-3 font-editor-mono text-[10px] uppercase tracking-wider opacity-40 sm:block">
          ⌘B ⌘I ⌘K ⌘S
        </span>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && imageRangeRef.current) {
            void uploadImage(file, imageRangeRef.current);
          }
          e.target.value = "";
        }}
      />

      {/* ── Writing surface + preview ───────────────────────────────── */}
      <div
        className={`grid ${
          preview === "split"
            ? "grid-cols-1 lg:grid-cols-2"
            : "grid-cols-1"
        }`}
      >
        <div className={preview === "only" ? "hidden" : "flex flex-col"}>
          <div className="border-b border-border px-4 pt-4 pb-3">
            <input
              value={post.title}
              onChange={(e) => {
                setField("title", e.target.value);
                if (!slugLocked) setSlug(slugify(e.target.value));
              }}
              placeholder="Title"
              className="w-full bg-transparent font-editor-serif text-3xl font-bold tracking-tight outline-none placeholder:opacity-25"
            />
          </div>

          <div className="grid grid-cols-1 gap-px border-b border-border bg-border sm:grid-cols-4">
            {[
              {
                label: "slug",
                node: (
                  <div className="flex items-center gap-1">
                    <input
                      value={slug}
                      onChange={(e) => {
                        setSlugLocked(true);
                        setSlug(slugify(e.target.value));
                      }}
                      placeholder="auto-from-title"
                      className="w-full bg-transparent py-2 text-xs outline-none placeholder:opacity-25"
                    />
                    {isExisting && (
                      <span className="font-editor-mono text-[10px] uppercase opacity-40">
                        id set
                      </span>
                    )}
                  </div>
                ),
              },
              {
                label: "date",
                node: (
                  <input
                    type="date"
                    // Drafts carry an epoch sentinel internally; showing 1970-01-01
                    // would just confuse the owner, so surface today instead.
                    value={
                      post.publishedAt.startsWith("1970-01-01")
                        ? new Date().toISOString().slice(0, 10)
                        : post.publishedAt.slice(0, 10)
                    }
                    onChange={(e) =>
                      setField("publishedAt", e.target.value || new Date().toISOString())
                    }
                    className="w-full bg-transparent py-2 text-xs outline-none"
                  />
                ),
              },
              {
                label: "tags",
                node: (
                  <input
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                    onBlur={addTag}
                    placeholder={post.tags.length ? post.tags.join(", ") : "add + enter"}
                    className="w-full bg-transparent py-2 text-xs outline-none placeholder:opacity-25"
                  />
                ),
              },
              {
                label: "image",
                node: (
                  <div className="flex items-center gap-1 py-2">
                    {featuredUploading ? (
                      <span className="text-xs opacity-50">uploading…</span>
                    ) : post.featuredImage ? (
                      <>
                        <span className="max-w-[8ch] truncate text-xs">attached</span>
                        <button
                          type="button"
                          onClick={() => setField("featuredImage", "")}
                          className="text-xs underline hover:text-destructive"
                        >
                          remove
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          imageRangeRef.current = null;
                          fileInputRef.current?.click();
                        }}
                        className="text-xs underline"
                      >
                        upload
                      </button>
                    )}
                  </div>
                ),
              },
            ].map((cell) => (
              <div key={cell.label} className="bg-background px-4">
                <span className="block font-editor-mono text-[10px] uppercase tracking-wider opacity-40">
                  {cell.label}
                </span>
                {cell.node}
              </div>
            ))}
          </div>

          <textarea
            ref={textareaRef}
            value={post.content}
            onChange={(e) => setField("content", e.target.value)}
            onKeyDown={handleKeyDown}
            onDrop={(e) => {
              const file = e.dataTransfer.files?.[0];
              if (file && file.type.startsWith("image/")) {
                e.preventDefault();
                void uploadImage(file, {
                  start: e.currentTarget.selectionStart,
                  end: e.currentTarget.selectionEnd,
                });
              }
            }}
            placeholder="Write. Markdown works: ## heading, **bold**, _italic_, > quote, - list, `code`, [link](url)"
            spellCheck
            className="editor-textarea min-h-[60vh] w-full flex-1 resize-none bg-background px-6 py-8 leading-relaxed outline-none placeholder:opacity-25"
          />
        </div>

        {preview === "split" && previewNode}
        {preview === "only" && (
          <div className="min-h-[60vh]">
            <div className="border-b border-border px-4 pt-4 pb-3 font-editor-serif text-3xl font-bold tracking-tight">
              {post.title || "Title"}
            </div>
            {previewNode}
          </div>
        )}
      </div>

      {/* ── Footer: back link ───────────────────────────────────────── */}
      <div className="flex items-center justify-between border-t-2 border-foreground px-4 py-2.5">
        <Link
          href="/write"
          className="font-editor-mono text-xs uppercase tracking-wider underline underline-offset-4 hover:text-primary"
        >
          ← all writings
        </Link>
        <span className="font-editor-mono text-[10px] uppercase tracking-wider opacity-40">
          {status === "draft" ? "draft" : "published"}
        </span>
      </div>
    </div>
  );
}
