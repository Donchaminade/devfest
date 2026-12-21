/** URL publique du site, sans slash final. */
export const DEFAULT_SITE_URL = "https://devfest-beta.vercel.app";

function normalizeSiteUrl(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return "https://" + trimmed;
}

/**
 * Domaine canonique utilisé par le sitemap, robots.txt et les URLs absolues.
 * Priorité : NEXT_PUBLIC_SITE_URL, puis SITE_URL, puis le domaine de production
 * déjà utilisé dans le dépôt (devfest-beta.vercel.app).
 */
export function getSiteUrl(): string {
  const fromEnv = normalizeSiteUrl(
    process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || ""
  );
  if (fromEnv) return fromEnv;
  return DEFAULT_SITE_URL;
}
