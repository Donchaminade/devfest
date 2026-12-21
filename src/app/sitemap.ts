import type { MetadataRoute } from "next";
import { loadPublicSiteData } from "@/lib/api";
import { fetchEditions, mergeArchivedEditions } from "@/lib/editions";
import { getSiteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";

const STATIC_ROUTES: {
  path: string;
  changeFrequency: NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;
  priority: number;
}[] = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/agenda", changeFrequency: "daily", priority: 0.9 },
  { path: "/archives", changeFrequency: "weekly", priority: 0.8 },
  { path: "/galerie", changeFrequency: "weekly", priority: 0.7 },
  { path: "/boutique", changeFrequency: "weekly", priority: 0.7 },
  { path: "/benevoles", changeFrequency: "weekly", priority: 0.7 },
  { path: "/nous-rejoindre", changeFrequency: "weekly", priority: 0.8 },
  { path: "/a-propos", changeFrequency: "monthly", priority: 0.6 },
  { path: "/impact", changeFrequency: "monthly", priority: 0.6 },
  { path: "/partenariat", changeFrequency: "monthly", priority: 0.7 },
  { path: "/objets-perdus", changeFrequency: "weekly", priority: 0.5 },
  { path: "/call-for-speakers", changeFrequency: "weekly", priority: 0.7 },
  { path: "/call-for-benevoles", changeFrequency: "weekly", priority: 0.7 },
  { path: "/call-for-medias", changeFrequency: "weekly", priority: 0.6 },
  { path: "/call-for-community-partners", changeFrequency: "weekly", priority: 0.6 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.6 },
  { path: "/mentions-legales", changeFrequency: "yearly", priority: 0.3 },
  { path: "/confidentialite", changeFrequency: "yearly", priority: 0.3 },
];

function absoluteUrl(base: string, path: string): string {
  if (path === "/") return base + "/";
  return base + path;
}

function parseDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const now = new Date();
  const [site, editions] = await Promise.all([loadPublicSiteData(), fetchEditions()]);
  const archives = mergeArchivedEditions(site.archives, editions.archivedEditions);

  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: absoluteUrl(base, route.path),
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  for (const archive of archives) {
    const year = Number(archive.year);
    if (!year) continue;
    entries.push({
      url: absoluteUrl(base, "/archives/" + year),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    });
  }

  for (const event of site.events) {
    const slug = String(event.slug || "").trim();
    if (!slug) continue;
    entries.push({
      url: absoluteUrl(base, "/agenda/" + slug),
      lastModified: parseDate(event.endDate || event.date) ?? now,
      changeFrequency: "weekly",
      priority: 0.6,
    });
  }

  for (const volunteer of site.volunteers) {
    const slug = String(volunteer.slug || "").trim();
    if (!slug) continue;
    entries.push({
      url: absoluteUrl(base, "/benevoles/" + slug),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    });
  }

  const seen = new Set<string>();
  return entries.filter((entry) => {
    if (seen.has(entry.url)) return false;
    seen.add(entry.url);
    return true;
  });
}
