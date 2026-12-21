import { SEED_GOODIES } from "./seed-data";
import { getSiteUrl } from "./site-url";
import { findGoodieBySlug } from "./goodies";
import type { GoodieItem, GoodieStatus, LostFoundItem } from "./types";

const DEFAULT_API_URL = "https://devfest-api.grosbit.com";

export function getServerApiBase(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL || process.env.API_URL || DEFAULT_API_URL;
  return raw.trim().replace(/\/+$/, "") || DEFAULT_API_URL;
}

/**
 * Résout une URL d'image (upload API, chemin public local ou URL absolue)
 * en URL absolue utilisable dans les balises OpenGraph / Twitter.
 */
export function resolveAbsoluteImageUrl(url?: string | null): string {
  const siteUrl = getSiteUrl();
  const fallback = `${siteUrl}/og-hero.jpg`;
  if (!url) return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/uploads/")) {
    return `${getServerApiBase()}${trimmed}`;
  }
  if (trimmed.startsWith("/")) {
    return `${siteUrl}${trimmed}`;
  }
  return `${siteUrl}/${trimmed}`;
}

type LooseRecord = Record<string, unknown>;

function asString(value: unknown, fallback = ""): string {
  if (value === null || value === undefined) return fallback;
  return String(value);
}

function asStringList(value: unknown): string[] {
  let list: unknown = value;
  if (typeof list === "string") {
    try {
      list = JSON.parse(list);
    } catch {
      return [];
    }
  }
  return Array.isArray(list) ? list.map((x) => asString(x)).filter(Boolean) : [];
}

function asBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (["1", "true", "yes", "on"].includes(v)) return true;
    if (["0", "false", "no", "off", ""].includes(v)) return false;
  }
  return fallback;
}

function resolveServerMediaUrl(url: string): string {
  const trimmed = (url || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/uploads/")) {
    return `${getServerApiBase()}${trimmed}`;
  }
  return trimmed;
}

function normalizeServerGoodie(input: unknown, idx = 0): GoodieItem {
  const raw: LooseRecord = input && typeof input === "object" ? (input as LooseRecord) : {};
  const statusRaw = asString(raw.status, "Disponible");
  const status: GoodieStatus =
    statusRaw === "Précommande" || statusRaw === "Épuisé" ? statusRaw : "Disponible";
  const categoryRaw = asString(raw.category, "Accessoire");
  const category: GoodieItem["category"] =
    categoryRaw === "Textile" || categoryRaw === "Papeterie" ? categoryRaw : "Accessoire";
  const priceRaw = raw.price;
  const price =
    priceRaw === null || priceRaw === undefined || priceRaw === ""
      ? null
      : Number(priceRaw);
  const promoRaw = raw.promoPrice ?? raw.promo_price;
  const promoPrice =
    promoRaw === null || promoRaw === undefined || promoRaw === ""
      ? null
      : Number(promoRaw);
  return {
    id: asString(raw.id, `gd-${idx + 1}`),
    name: asString(raw.name, "Goodie GDG Lomé"),
    category,
    description: asString(raw.description),
    price: Number.isFinite(price) ? price : null,
    priceLabel: asString(raw.priceLabel ?? raw.price_label, price ? `${price} F CFA` : "Sur demande"),
    promoPrice: Number.isFinite(promoPrice) ? promoPrice : null,
    promoPriceLabel: asString(raw.promoPriceLabel ?? raw.promo_price_label) || undefined,
    onPromo: asBool(raw.onPromo ?? raw.on_promo, false),
    status,
    sizes: asStringList(raw.sizes ?? raw.sizes_json),
    image: resolveServerMediaUrl(asString(raw.image)),
    edition: asString(raw.edition) || undefined,
  };
}

export async function fetchServerLostFoundItems(): Promise<LostFoundItem[]> {
  const apiBase = getServerApiBase();
  try {
    const res = await fetch(`${apiBase}/lost-found`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const json = await res.json();
    const rows = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
    return rows.map((raw: LooseRecord, idx: number): LostFoundItem => {
      const imgs = asStringList(raw.images ?? raw.images_json)
        .map(resolveServerMediaUrl)
        .filter(Boolean);
      return {
        id: Number(raw.id ?? idx + 1),
        type: asString(raw.type) === "found" ? "found" : "lost",
        eventSlug:
          raw.eventSlug ?? raw.event_slug
            ? asString(raw.eventSlug ?? raw.event_slug)
            : null,
        eventTitle: asString(raw.eventTitle ?? raw.event_title, "Événement GDG Lomé"),
        personName:
          raw.personName ?? raw.person_name
            ? asString(raw.personName ?? raw.person_name)
            : null,
        itemTitle: asString(raw.itemTitle ?? raw.item_title, "Objet"),
        description: raw.description ? asString(raw.description) : null,
        locationHint:
          raw.locationHint ?? raw.location_hint
            ? asString(raw.locationHint ?? raw.location_hint)
            : null,
        images: imgs,
        status: asString(raw.status) === "resolved" ? "resolved" : "open",
        contactNote:
          raw.contactNote ?? raw.contact_note
            ? asString(raw.contactNote ?? raw.contact_note)
            : null,
        notifiedCount: Number(raw.notifiedCount ?? raw.notified_count ?? 0),
        createdAt: asString(raw.createdAt ?? raw.created_at),
        updatedAt: asString(raw.updatedAt ?? raw.updated_at),
      };
    });
  } catch {
    return [];
  }
}

export async function fetchServerLostFoundById(id: number): Promise<LostFoundItem | null> {
  if (!Number.isFinite(id) || id <= 0) return null;
  const items = await fetchServerLostFoundItems();
  return items.find((item) => item.id === id) ?? null;
}

export async function fetchServerBoutiqueEnabled(): Promise<boolean> {
  const apiBase = getServerApiBase();
  try {
    const res = await fetch(`${apiBase}/settings`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return true;
    const json = await res.json();
    const raw = json?.data ?? json;
    if (!raw || typeof raw !== "object") return true;
    const value = (raw as LooseRecord).boutiqueEnabled ?? (raw as LooseRecord).boutique_enabled;
    if (value === undefined || value === null) return true;
    return asBool(value, true);
  } catch {
    return true;
  }
}

export async function fetchServerGoodies(): Promise<GoodieItem[]> {
  const apiBase = getServerApiBase();
  try {
    const res = await fetch(`${apiBase}/goodies`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return SEED_GOODIES;
    const json = await res.json();
    const rows = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
    if (rows.length === 0) return SEED_GOODIES;
    return rows.map((g: unknown, idx: number) => normalizeServerGoodie(g, idx));
  } catch {
    return SEED_GOODIES;
  }
}

export async function fetchServerGoodieBySlug(slug: string): Promise<{
  item: GoodieItem | null;
  allGoodies: GoodieItem[];
}> {
  const allGoodies = await fetchServerGoodies();
  const item = findGoodieBySlug(allGoodies, slug);
  return { item, allGoodies };
}
