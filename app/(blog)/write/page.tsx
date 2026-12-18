import WritingsManager from "./writings-manager";

export const metadata = {
  title: "The Writing Desk",
  robots: { index: false, follow: false },
};

export default function WriteIndexPage() {
  return <WritingsManager />;
}
