import type { ReactNode } from "react";
import { JetBrains_Mono, Newsreader } from "next/font/google";

// The writing desk gets its own faces: Newsreader for prose and titles,
// JetBrains Mono for the chrome. Loaded here so only /write pays for them.
const editorNewsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-editor-newsreader",
  display: "swap",
});

const editorMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-editor-jetbrains",
  display: "swap",
});

export default function WriteLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${editorNewsreader.variable} ${editorMono.variable} theme-light`}
    >
      {children}
    </div>
  );
}
