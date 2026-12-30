// 組み立てのときに作る、お知らせの記事ページ。
import { getCollection } from "astro:content";
import { getCmsNews } from "./siteCms";
import { newsSlug } from "./newsPath";
import type { CmsNews } from "./siteCmsClient";

export async function newsPages(): Promise<Map<string, CmsNews>> {
  const pages = new Map<string, CmsNews>();
  for (const post of await getCollection("news", ({ data }) => data.published)) {
    const slug = post.id.replace(/\.md$/, "");
    pages.set(slug, {
      id: slug, slug, date: post.data.date.toISOString().slice(0, 10), title: post.data.title, summary: post.data.summary,
      body: post.body, imageUrl: post.data.image || undefined, imageAlt: post.data.imageAlt || undefined,
    });
  }
  for (const item of await getCmsNews()) {
    const slug = newsSlug(item);
    if (slug) pages.set(slug, item);
  }
  return pages;
}
export const knownSlugs = async () => [...(await newsPages()).keys()];
