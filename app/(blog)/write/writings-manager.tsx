"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import LoginModal from "@/components/LoginModal";

interface Writing {
  id: string;
  title: string;
  author: string;
  publishedAt: string;
  readTime: string;
  tags: string[];
}

export default function WritingsManager() {
  const router = useRouter();
  const [writings, setWritings] = useState<Writing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);

  useEffect(() => {
    fetch("/api/auth/status")
      .then((r) => r.json())
      .then((data) => {
        setAuthed(data.isAdmin === true);
        if (data.isAdmin !== true) setLoginOpen(true);
      })
      .catch(() => {
        setAuthed(false);
        setLoginOpen(true);
      });
  }, []);

  const loadWritings = () => {
    setLoading(true);
    fetch("/api/blogs")
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load writings");
        return r.json();
      })
      .then((data) => setWritings(data.blogs || []))
      .catch(() => setError("Failed to load writings"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (authed) loadWritings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed]);

  const handleDelete = async (id: string, title: string) => {
    setDeleting(id);
    setError("");
    try {
      const res = await fetch(`/api/blogs/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete");
      setWritings((prev) => prev.filter((w) => w.id !== id));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setDeleting(null);
      setConfirmId(null);
    }
  };

  if (authed === null || (authed === false && loginOpen === false)) {
    return (
      <main className="theme-light editor-page min-h-screen bg-background text-foreground">
        <div className="mx-auto max-w-3xl px-6 pt-24 text-center font-editor-mono text-xs uppercase tracking-wider opacity-50">
          checking…
        </div>
      </main>
    );
  }

  if (!authed) {
    return (
      <main className="theme-light editor-page min-h-screen bg-background text-foreground">
        <LoginModal
          isOpen={loginOpen}
          onClose={() => {
            setLoginOpen(false);
            router.push("/blog");
          }}
        />
        <div className="mx-auto max-w-3xl px-6 pt-24 text-center">
          <p className="font-editor-serif text-2xl">Keep out.</p>
          <p className="mt-2 font-editor-mono text-xs uppercase tracking-wider opacity-50">
            the writing desk is locked
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="theme-light editor-page min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 pt-16 pb-24">
        <nav className="mb-10 text-center">
          <Link
            href="/home"
            className="text-muted-foreground hover:text-foreground hover:underline underline-offset-4"
          >
            home
          </Link>
          <span className="text-muted-foreground" aria-hidden>
            {" | "}
          </span>
          <Link
            href="/blog"
            className="text-muted-foreground hover:text-foreground hover:underline underline-offset-4"
          >
            all posts
          </Link>
        </nav>

        <header className="flex items-end justify-between border-b-2 border-foreground pb-4">
          <h1 className="font-editor-serif text-4xl font-bold tracking-tighter">
            The Writing Desk
          </h1>
          <Link
            href="/write/new"
            className="border-2 border-foreground bg-foreground px-3 py-1.5 font-editor-mono text-xs uppercase tracking-wider text-background hover:opacity-85"
          >
            + New writing
          </Link>
        </header>

        {error && (
          <p className="mt-6 border border-destructive bg-destructive/10 px-3 py-2 font-editor-mono text-xs uppercase tracking-wider text-destructive">
            {error}
          </p>
        )}

        {loading ? (
          <p className="py-12 font-editor-mono text-xs uppercase tracking-wider opacity-50">
            loading…
          </p>
        ) : writings.length === 0 ? (
          <p className="py-12 text-muted-foreground">
            Nothing written yet.{" "}
            <Link href="/write/new" className="underline underline-offset-4">
              Start the first one →
            </Link>
          </p>
        ) : (
          <ul>
            {writings.map((w) => {
              const isDraft = new Date(w.publishedAt).getTime() === 0;
              return (
                <li
                  key={w.id}
                  className="flex items-center justify-between gap-4 border-b border-border py-4"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/write/${w.id}`}
                      className="block truncate font-editor-serif text-lg font-semibold hover:underline underline-offset-4"
                    >
                      {w.title}
                      {isDraft && (
                        <span className="ml-2 align-middle border border-foreground px-1.5 py-0.5 font-editor-mono text-[10px] uppercase tracking-wider">
                          draft
                        </span>
                      )}
                    </Link>
                    <p className="mt-1 font-editor-mono text-[11px] uppercase tracking-wider opacity-50">
                      {isDraft
                        ? "not published"
                        : new Date(w.publishedAt).toLocaleDateString("en-US", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                      {w.readTime ? ` · ${w.readTime}` : ""}
                      {w.tags.length ? ` · ${w.tags.join(", ")}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/write/${w.id}`}
                      className="border border-foreground px-2.5 py-1 font-editor-mono text-[11px] uppercase tracking-wider hover:bg-muted"
                    >
                      Edit
                    </Link>
                    {confirmId === w.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDelete(w.id, w.title)}
                          disabled={deleting === w.id}
                          className="border border-destructive bg-destructive px-2.5 py-1 font-editor-mono text-[11px] uppercase tracking-wider text-destructive-foreground disabled:opacity-40"
                        >
                          {deleting === w.id ? "…" : "Confirm"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmId(null)}
                          className="border border-foreground px-2.5 py-1 font-editor-mono text-[11px] uppercase tracking-wider hover:bg-muted"
                        >
                          Keep
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmId(w.id)}
                        className="border border-border px-2.5 py-1 font-editor-mono text-[11px] uppercase tracking-wider text-destructive hover:border-destructive"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
