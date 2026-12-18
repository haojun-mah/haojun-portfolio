import type { ReactNode } from "react";

// The writing desk forces the light theme (matches the hand-written blog
// look even in dark mode). Fonts come from the parent layouts: Newsreader
// from (blog), JetBrains Mono from root (--font-editor-jetbrains).
export default function WriteLayout({ children }: { children: ReactNode }) {
  return <div className="theme-light">{children}</div>;
}
