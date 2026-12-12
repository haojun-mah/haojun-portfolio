import type { MetadataRoute } from "next";
import { getAllPosts } from "@/lib/posts";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  const postEntries: MetadataRoute.Sitemap = getAllPosts().map((post) => ({
    url: `https://www.haojunmah.app/blog/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [
    {
      url: "https://www.haojunmah.app/",
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: "https://www.haojunmah.app/home",
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: "https://www.haojunmah.app/blog",
      lastModified,
      changeFrequency: "daily",
      priority: 0.8,
    },
    ...postEntries,
  ];
}
