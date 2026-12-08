import { Newsreader } from "next/font/google";

// Editorial serif for blog headings. The CSS variable is consumable through
// the .font-newsreader utility in globals.css; body text stays Geist Sans.
const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-newsreader",
  display: "swap",
});

export default function BlogLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <div className={newsreader.variable}>{children}</div>;
}
