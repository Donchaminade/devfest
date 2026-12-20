import {
  DEFAULT_SITE_SETTINGS,
  SEED_ARCHIVES,
  SEED_EVENTS,
  SEED_GOODIES,
  SEED_VOLUNTEERS,
} from "./seed-data";
import type {
  ArchiveEdition,
  EventItem,
  GoodieItem,
  SiteSettings,
  VolunteerItem,
} from "./types";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");

async function fetchPublic<T>(path: string, fallback: T): Promise<T> {
  if (!API_BASE) return fallback;
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return fallback;
    const json = await res.json();
    const data = json?.data ?? json;
    if (Array.isArray(data) && data.length > 0) return data as T;
    if (data && typeof data === "object" && !Array.isArray(data)) return data as T;
    return fallback;
  } catch {
    return fallback;
  }
}

export async function loadPublicSiteData(): Promise<{
  settings: SiteSettings;
  events: EventItem[];
  archives: ArchiveEdition[];
  goodies: GoodieItem[];
  volunteers: VolunteerItem[];
  source: "api" | "seed";
}> {
  if (!API_BASE) {
    return {
      settings: DEFAULT_SITE_SETTINGS,
      events: SEED_EVENTS,
      archives: SEED_ARCHIVES,
      goodies: SEED_GOODIES,
      volunteers: SEED_VOLUNTEERS,
      source: "seed",
    };
  }
  const [settings, events, archives, goodies, volunteers] = await Promise.all([
    fetchPublic<SiteSettings>("/settings", DEFAULT_SITE_SETTINGS),
    fetchPublic<EventItem[]>("/events", SEED_EVENTS),
    fetchPublic<ArchiveEdition[]>("/archives", SEED_ARCHIVES),
    fetchPublic<GoodieItem[]>("/goodies", SEED_GOODIES),
    fetchPublic<VolunteerItem[]>("/volunteers", SEED_VOLUNTEERS),
  ]);
  return { settings, events, archives, goodies, volunteers, source: "api" };
}
